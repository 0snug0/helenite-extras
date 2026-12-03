// The sidebar view: pull requests and commits of the repository, as lists. A row opens the item in the main pane.
import { ItemView, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import type GithubPlugin from './main';
import { listCommits, listPulls } from './gh';
import type { CommitSummary, PullSummary } from './parse';
import { openDetail } from './detail-view';
import { ago, ghContext, prTone } from './context';

export const VIEW_SIDEBAR = 'github-sidebar';

type Tab = 'pulls' | 'commits';

export class GithubSidebarView extends ItemView {
  private tab: Tab = 'pulls';
  private pulls: PullSummary[] | null = null;
  private commits: CommitSummary[] | null = null;
  private loading = false;
  private error = '';
  private seq = 0;
  private watch: { stop(): void } | null = null;

  constructor(leaf: WorkspaceLeaf, private plugin: GithubPlugin) {
    super(leaf);
  }

  getViewType(): string { return VIEW_SIDEBAR; }
  getDisplayText(): string { return 'GitHub'; }
  getIcon(): string { return 'git-pull-request'; }

  getState(): Record<string, unknown> {
    return { tab: this.tab };
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const tab = (state as { tab?: unknown } | null)?.tab;
    if (tab === 'pulls' || tab === 'commits') this.tab = tab;
    result.history = true;
    await super.setState(state, result);
    this.draw();
    void this.reload();
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('github-sidebar');
    this.watch = ui.watchPane(this.contentEl, () => this.draw());
    this.draw();
    void this.reload();
  }

  onClose(): Promise<void> {
    this.watch?.stop();
    return Promise.resolve();
  }

  /** Reloads the list of the tab on show. A refresh from the command palette reloads both. */
  async reload(): Promise<void> {
    const seq = ++this.seq;
    this.loading = true;
    this.error = '';
    this.draw();
    try {
      const ctx = ghContext(this.app, this.plugin.settings);
      const { prState, prLimit, commitLimit } = this.plugin.settings;
      if (this.tab === 'pulls') {
        const pulls = await listPulls(ctx, prState, prLimit);
        if (seq === this.seq) this.pulls = pulls;
      } else {
        const commits = await listCommits(ctx, commitLimit);
        if (seq === this.seq) this.commits = commits;
      }
    } catch (e) {
      if (seq === this.seq) this.error = (e as Error).message;
    } finally {
      if (seq === this.seq) {
        this.loading = false;
        this.draw();
      }
    }
  }

  draw(): void {
    const el = this.contentEl;
    el.empty();
    const bar = ui.toolbar(el, { label: 'GitHub', sticky: true });
    ui.tabs<Tab>(bar, {
      tabs: [
        { id: 'pulls', text: 'Pull requests', badge: this.pulls?.length },
        { id: 'commits', text: 'Commits', badge: this.commits?.length },
      ],
      value: this.tab,
      onSelect: (id) => void this.leaf.setViewState({ type: VIEW_SIDEBAR, active: true, state: { tab: id } }),
    });
    ui.button(bar, { icon: 'refresh-cw', label: 'Refresh', variant: 'icon', onClick: () => void this.reload() });

    if (this.error) return void ui.errorState(el, this.error, () => void this.reload(), { variant: 'pane' });
    if (this.loading && !this.itemsForTab().length) return void ui.loadingState(el, 'Loading…');
    if (this.tab === 'pulls') this.drawPulls(el);
    else this.drawCommits(el);
  }

  private itemsForTab(): unknown[] {
    return (this.tab === 'pulls' ? this.pulls : this.commits) ?? [];
  }

  private drawPulls(el: HTMLElement): void {
    const pulls = this.pulls ?? [];
    if (!pulls.length) return void ui.emptyState(el, 'No pull requests.', { variant: 'pane' });
    const group = ui.listGroup(el, { title: 'Pull requests', count: pulls.length });
    for (const pr of pulls) {
      const state = pr.isDraft ? 'draft' : pr.state.toLowerCase();
      ui.listRow(group.body, {
        title: `#${pr.number} ${pr.title}`,
        sub: `${pr.author} · ${pr.headRefName}`,
        meta: ago(pr.updatedAt),
        status: { text: state, tone: pr.isDraft ? 'default' : prTone(pr.state) },
        onClick: () => void openDetail(this.app, { kind: 'pull', number: pr.number }),
      });
    }
  }

  private drawCommits(el: HTMLElement): void {
    const commits = this.commits ?? [];
    if (!commits.length) return void ui.emptyState(el, 'No commits.', { variant: 'pane' });
    const group = ui.listGroup(el, { title: 'Commits', count: commits.length });
    for (const c of commits) {
      ui.listRow(group.body, {
        title: c.subject,
        sub: c.author,
        meta: ago(c.date),
        chips: [c.short],
        onClick: () => void openDetail(this.app, { kind: 'commit', sha: c.sha }),
      });
    }
  }
}
