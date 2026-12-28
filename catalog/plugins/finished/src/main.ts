// Finished: a calendar of the tickets your agents finished, and a day's list in its daily note.
import { Plugin, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { addToDaily, dailyNotes } from './daily';
import { dayKey, type ProjectGroup } from './days';
import { openTicket, readQueue } from './queue';
import { FinishedView, VIEW_TYPE, type FinishedHost } from './view';

export default class FinishedPlugin extends Plugin implements FinishedHost {
  private names = new Map<string, string>();
  /** Project ids already looked up, so an unknown one is not asked for again and again. */
  private asked = new Set<string>();
  private drawn = '';
  private adding = false;

  async onload(): Promise<void> {
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new FinishedView(leaf, this));
    this.addCommand({ id: 'open', name: 'Show', icon: 'calendar-check', callback: () => void this.openView() });
    this.addCommand({ id: 'open-right', name: 'Show in right sidebar', icon: 'calendar-check', callback: () => void this.openView(true) });
    this.registerEvent((this.app.workspace as any).on('work-queue:changed', () => this.refresh()));
    // The queue or Daily notes turned on or off says nothing, and midnight moves today.
    this.registerInterval(window.setInterval(() => this.refresh(), 5000));
    this.app.workspace.onLayoutReady(() => this.refresh());
  }

  private plugin(id: string): unknown {
    return (this.app as any).plugins?.getPlugin?.(id);
  }

  queue() {
    const queue = readQueue((id) => this.plugin(id));
    if (queue?.tickets.some((t) => !this.asked.has(t.vault))) {
      for (const t of queue.tickets) this.asked.add(t.vault);
      void this.readNames();
    }
    return queue;
  }

  private async readNames(): Promise<void> {
    const api = (window as unknown as { helenite?: { vaults?: { list?(): Promise<{ id?: string; name?: string }[]> } } }).helenite?.vaults;
    const list = await Promise.resolve(api?.list?.()).catch(() => null);
    for (const v of list ?? []) if (v.id && v.name) this.names.set(v.id, v.name);
    this.refresh();
  }

  projectName(id: string): string {
    return this.names.get(id) ?? (id === this.queue()?.here ? this.hereName() : id);
  }

  hereName(): string {
    return this.app.vault.getName();
  }

  canAddToDaily(): boolean {
    return !!dailyNotes(this.app);
  }

  /** Redraws the open views when what they show has changed. */
  refresh(): void {
    if (!this.app.workspace.getLeavesOfType(VIEW_TYPE).length) return;
    const queue = this.queue();
    const done = queue?.tickets.filter((t) => t.status === 'done').map((t) => [t.id, t.title, t.closed, t.vault]);
    const now = JSON.stringify([queue?.here, done, [...this.names], this.canAddToDaily(), dayKey(new Date())]);
    if (now === this.drawn) return;
    this.drawn = now;
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof FinishedView) leaf.view.draw();
  }

  async addToDaily(day: string, groups: ProjectGroup[]): Promise<void> {
    const daily = dailyNotes(this.app);
    if (!daily || this.adding) return;
    this.adding = true;
    try {
      const list = groups.map((g) => ({ project: this.projectName(g.vault), tickets: g.tickets }));
      const { added, path } = await addToDaily(this.app, daily, day, list);
      const note = path.replace(/\.md$/, '');
      ui.notice(added ? `Added ${added} ${added === 1 ? 'ticket' : 'tickets'} to ${note}.` : `${note} already names them all.`, { kind: 'success' });
    } catch (e) {
      ui.notice(`Could not add to the daily note: ${e instanceof Error ? e.message : String(e)}`, { kind: 'error' });
    } finally {
      this.adding = false;
    }
  }

  async openTicket(id: string): Promise<void> {
    if (!(await openTicket((p) => this.plugin(p), id))) ui.notice(`Could not open ${id} in the work queue.`, { kind: 'error' });
  }

  async openView(right = false): Promise<void> {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE).find((l) => !right || l.getRoot() === workspace.rightSplit);
    const leaf = existing ?? (right ? workspace.getRightLeaf(false) : workspace.getLeaf('tab'));
    if (!leaf) return;
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
    this.refresh();
  }
}
