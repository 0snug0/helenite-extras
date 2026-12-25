// Feedback inbox: the reports agents file in your Helenite folder, and one click to make a ticket of one.
import { watch, type FSWatcher } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Plugin, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { matchReports, shownState, type Match } from './match';
import { queueSnapshot, tickets } from './queue';
import { vaultName, type Report } from './report';
import { ReportStore } from './store';
import { fileTicket, ticketPrompt } from './ticket';
import { FeedbackView, VIEW_TYPE, type FeedbackHost } from './view';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default class FeedbackInboxPlugin extends Plugin implements FeedbackHost {
  reports: Report[] = [];
  names = new Map<string, string>();
  matches = new Map<string, Match>();
  loaded = false;
  error = '';
  /** Reports whose ticket is being written, so a second click files nothing. */
  readonly filing = new Set<string>();
  private store!: ReportStore;
  private badge: { set(n: number): void } | null = null;
  private watcher: FSWatcher | null = null;
  private pending = 0;
  private reads = 0;
  private matching = 0;
  /** What the matches were made from, to make them again only when it changes. */
  private matched: { reports: string; queue: readonly unknown[] | null } = { reports: '', queue: null };

  async onload(): Promise<void> {
    const root = (this.app.vault as unknown as { userRoot?: string }).userRoot || join(homedir(), '.helenite');
    this.store = new ReportStore(join(root, 'feedback'));
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new FeedbackView(leaf, this));
    const ribbon = this.addRibbonIcon('message-square-warning', 'Feedback inbox', () => void this.openView());
    this.badge = ui.countBadge(ribbon, 0, { overlay: true, max: 99, label: 'new reports' });
    this.addCommand({ id: 'open', name: 'Open feedback inbox', callback: () => void this.openView() });
    // Agents write from outside this window: the watch catches that, the interval a folder made later.
    this.registerInterval(window.setInterval(() => void this.reload(), 30_000));
    this.register(() => (window.clearTimeout(this.pending), window.clearTimeout(this.matching), this.watcher?.close()));
    this.registerEvent((this.app.workspace as any).on('work-queue:changed', () => {
      window.clearTimeout(this.matching);
      this.matching = window.setTimeout(() => this.queueChanged(), 200);
    }));
    this.app.workspace.onLayoutReady(() => void this.reload());
  }

  private watchFolder(): void {
    if (this.watcher) return;
    try {
      this.watcher = watch(this.store.dir, () => {
        window.clearTimeout(this.pending);
        this.pending = window.setTimeout(() => void this.reload(), 200);
      });
      this.watcher.on('error', () => (this.watcher?.close(), (this.watcher = null)));
    } catch { /* no folder yet */ }
  }

  async reload(): Promise<void> {
    this.watchFolder();
    const read = ++this.reads;
    const before = this.signature();
    let reports = this.reports;
    let error = '';
    try {
      reports = await this.store.list();
    } catch (e) {
      error = `Could not read ${this.store.dir}: ${message(e)}`;
    }
    const api = (window as unknown as { helenite?: { vaults?: { list?(): Promise<{ id?: string; name?: string }[]> } } }).helenite?.vaults;
    const vaults = await Promise.resolve(api?.list?.()).catch(() => null);
    if (read !== this.reads) return;
    this.names = new Map((vaults ?? []).flatMap((v) => (v.id && v.name ? [[v.id, v.name] as [string, string]] : [])));
    this.reports = reports;
    this.error = error;
    const first = !this.loaded;
    this.loaded = true;
    this.match();
    if (first || before !== this.signature()) this.redraw();
  }

  private signature(): string {
    return JSON.stringify([this.error, this.reports, [...this.names], [...this.matches]]);
  }

  private queueChanged(): void {
    if (!this.loaded) return;
    const before = JSON.stringify([...this.matches]);
    this.match();
    if (before !== JSON.stringify([...this.matches])) this.redraw();
  }

  private match(): void {
    const queue = queueSnapshot(this.plugin('core-work-queue'));
    const reports = JSON.stringify(this.reports);
    if (queue !== this.matched.queue || reports !== this.matched.reports) {
      this.matched = { reports, queue };
      this.matches = matchReports(this.reports, tickets(queue));
    }
    this.badge?.set(this.reports.filter((r) => shownState(r, this.matches.get(r.id)) === 'new').length);
  }

  redraw(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof FeedbackView) leaf.view.draw();
  }

  async openView(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    const leaf = existing ?? this.app.workspace.getLeaf('tab');
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(leaf);
    await this.reload();
  }

  private plugin(id: string): any {
    return (this.app as any).plugins?.getPlugin?.(id);
  }

  async makeTicket(r: Report): Promise<void> {
    if (this.filing.has(r.id) || r.problem) return;
    this.filing.add(r.id);
    this.redraw();
    let ticket = '';
    try {
      ticket = await fileTicket(this.plugin('core-work-queue'), ticketPrompt(r, r.vault && vaultName(r.vault, this.names)));
      await this.store.mark(r, { status: 'ticketed', ticket });
    } catch (e) {
      // With a ticket filed and the mark refused, say so: a second click would file it twice.
      ui.notice(ticket ? `Filed ${ticket}, but the report could not be marked: ${message(e)}` : message(e), { kind: 'error' });
    } finally {
      this.filing.delete(r.id);
      await this.reload();
      this.redraw();
    }
  }

  async dismiss(r: Report): Promise<void> {
    if (this.filing.has(r.id) || r.problem) return;
    try {
      await this.store.mark(r, { status: 'dismissed' });
    } catch (e) {
      ui.notice(`Could not dismiss the report: ${message(e)}`, { kind: 'error' });
    }
    await this.reload();
  }

  /** One property in its file, so no ticket that names it moves it again. */
  async moveBack(r: Report): Promise<void> {
    if (this.filing.has(r.id) || r.problem) return;
    try {
      await this.store.mark(r, r.state === 'ticketed' ? { status: 'new', matching: 'off' } : { matching: 'off' });
    } catch (e) {
      ui.notice(`Could not move the report back: ${message(e)}`, { kind: 'error' });
    }
    await this.reload();
  }

  /** False when the ticket cannot be shown here, so the report can be shown instead. */
  async openTicket(id: string): Promise<boolean> {
    const queue = this.plugin('core-work-queue');
    if (typeof queue?.openTicket !== 'function') return false;
    return !!(await queue.openTicket(id));
  }

  async openSession(id: string): Promise<void> {
    const terminal = this.plugin('core-terminal');
    const opened = typeof terminal?.resumeSession === 'function' && (await terminal.resumeSession(id).catch(() => null));
    if (!opened) ui.notice('That session could not be opened from this window.', { kind: 'error' });
  }
}
