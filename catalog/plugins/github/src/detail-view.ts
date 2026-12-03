// The main-pane view: one pull request or one commit. Each opened item is a view state, so Back and Forward move between them.
// Layout: a fixed header, then two columns that scroll on their own (a narrow side rail, and the main content).
import { Component, ItemView, MarkdownRenderer, type App, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import type GithubPlugin from './main';
import { getCommit, getPull } from './gh';
import type { CommitDetail, PullDetail } from './parse';
import { ago, ghContext, prTone } from './context';
import { renderPullBody, renderCommitBody } from './detail-body';
import type { Markdown } from './markdown';

export const VIEW_DETAIL = 'github-detail';

export type DetailState = { kind: 'pull'; number: number } | { kind: 'commit'; sha: string };

/** Opens an item in the main pane, reusing the detail tab that is already open so Back returns to the last item. */
export async function openDetail(app: App, state: DetailState): Promise<void> {
  const leaf = app.workspace.getLeavesOfType(VIEW_DETAIL)[0] ?? app.workspace.getLeaf('tab');
  await leaf.setViewState({ type: VIEW_DETAIL, active: true, state });
  app.workspace.revealLeaf(leaf);
}

function parseState(raw: unknown): DetailState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as { kind?: unknown; number?: unknown; sha?: unknown };
  if (s.kind === 'pull' && typeof s.number === 'number') return { kind: 'pull', number: s.number };
  if (s.kind === 'commit' && typeof s.sha === 'string') return { kind: 'commit', sha: s.sha };
  return null;
}

export type Loaded = { kind: 'pull'; data: PullDetail } | { kind: 'commit'; data: CommitDetail };

export class GithubDetailView extends ItemView {
  private state: DetailState | null = null;
  private loaded: Loaded | null = null;
  private loading = false;
  private error = '';
  private seq = 0;
  /** Owns the markdown the view draws; its children are unloaded when the view closes. */
  private markdown = new Component();
  private md: Markdown = (parent, text) => {
    void MarkdownRenderer.render(this.app, text, parent, '', this.markdown);
  };

  constructor(leaf: WorkspaceLeaf, private plugin: GithubPlugin) {
    super(leaf);
  }

  getViewType(): string { return VIEW_DETAIL; }
  getDisplayText(): string {
    if (!this.state) return 'GitHub';
    return this.state.kind === 'pull' ? `PR #${this.state.number}` : `Commit ${this.state.sha.slice(0, 7)}`;
  }
  getIcon(): string { return 'git-pull-request'; }

  getState(): Record<string, unknown> {
    return this.state ? { ...this.state } : {};
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    this.state = parseState(state);
    this.loaded = null;
    this.error = '';
    result.history = true;
    await super.setState(state, result);
    this.draw();
    void this.fetchItem();
  }

  async onOpen(): Promise<void> {
    this.addChild(this.markdown);
    this.contentEl.addClass('github-detail');
    this.draw();
  }

  private async fetchItem(): Promise<void> {
    const s = this.state;
    if (!s) return;
    const seq = ++this.seq;
    this.loading = true;
    this.error = '';
    this.draw();
    try {
      const ctx = ghContext(this.app, this.plugin.settings);
      const loaded: Loaded = s.kind === 'pull'
        ? { kind: 'pull', data: await getPull(ctx, s.number) }
        : { kind: 'commit', data: await getCommit(ctx, s.sha) };
      if (seq === this.seq) this.loaded = loaded;
    } catch (e) {
      if (seq === this.seq) this.error = (e as Error).message;
    } finally {
      if (seq === this.seq) {
        this.loading = false;
        this.draw();
      }
    }
  }

  private draw(): void {
    const el = this.contentEl;
    el.empty();
    el.addClass('github-detail');
    if (!this.state) {
      ui.emptyState(el, 'Open a pull request or commit from the GitHub sidebar.');
      return;
    }
    const bar = ui.toolbar(el, { sticky: true });
    ui.button(bar, { icon: 'refresh-cw', label: 'Refresh', variant: 'icon', onClick: () => void this.fetchItem() });
    if (this.loaded?.kind === 'pull') {
      const url = this.loaded.data.url;
      ui.button(bar, { icon: 'external-link', label: 'Open on GitHub', variant: 'icon', onClick: () => window.open(url) });
    }
    if (this.error) return void ui.errorState(el, this.error, () => void this.fetchItem());
    if (this.loading && !this.loaded) return void ui.loadingState(el, 'Loading…');
    if (!this.loaded) return;

    this.drawHeader(el, this.loaded);
    const wrap = el.createDiv({ cls: 'github-split-wrap' });
    const split = wrap.createDiv({ cls: 'github-split' });
    const side = split.createDiv({ cls: 'github-side' });
    const main = split.createDiv({ cls: 'github-main' });
    if (this.loaded.kind === 'pull') renderPullBody(side, main, this.loaded.data, this.md);
    else renderCommitBody(side, main, this.loaded.data, this.md);
  }

  private drawHeader(el: HTMLElement, loaded: Loaded): void {
    const head = el.createDiv({ cls: 'github-head' });
    if (loaded.kind === 'pull') {
      const pr = loaded.data;
      head.createEl('h2', { cls: 'github-title', text: `${pr.title}` });
      const meta = head.createDiv({ cls: 'github-meta' });
      ui.statusText(meta, pr.isDraft ? 'Draft' : pr.state.toLowerCase(), prTone(pr.state));
      meta.createSpan({ text: `#${pr.number} · ${pr.author} · opened ${ago(pr.createdAt)} · ${pr.headRefName} → ${pr.baseRefName}` });
    } else {
      const c = loaded.data;
      head.createEl('h2', { cls: 'github-title', text: c.subject });
      head.createDiv({ cls: 'github-meta', text: `${c.short} · ${c.author} · ${ago(c.date)}` });
    }
  }
}

