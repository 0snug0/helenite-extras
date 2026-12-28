// The one `github` view: pull request list, commit list, a pull request, a commit. The screen is the view state, so
// every move is `leaf.setViewState` and Back and Forward walk it. A refresh only redraws; it never adds a step.
import { Component, ItemView, MarkdownRenderer, type Menu, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import type GithubPlugin from '../main';
import { ghContext } from '../context';
import { VIEW_GITHUB, isInSidePanel, openGithub, openInSidebar, parseState, type GithubState } from '../nav';
import { store } from '../store';
import type { CommitSummary, PullSummary } from '../parse';
import { drawCommits, drawPulls } from '../screens/lists';
import { drawItem, itemToolbar, type Item } from '../screens/detail';
import { drawToolbar } from './toolbar';
import type { ScreenEnv } from './types';
import { repoUrl, screenKey, titleOf } from './helpers';

type Data = PullSummary[] | CommitSummary[] | Item;

export class GithubView extends ItemView {
  private state: GithubState = { screen: 'pulls' };
  private data: Data | null = null;
  private loading = false;
  private error = '';
  private seq = 0;
  private repo = '';
  private compact = false;
  private watch: { refresh(): void; stop(): void; pane: { compact: boolean } } | null = null;
  /** Scroll positions by screen and area, kept across a redraw and across Back. */
  private scrolls = new Map<string, number>();
  private areas: { el: HTMLElement; key: string }[] = [];
  /** What was opened, by screen. */
  private kept = new Map<string, Map<string, number>>();
  private markdown = new Component();
  /** Markdown still being drawn: until it is, the screen is shorter than it will be. */
  private rendering: Promise<unknown>[] = [];
  private settling = false;
  private md: ScreenEnv['md'] = (parent, text) => {
    this.rendering.push(MarkdownRenderer.render(this.app, text, parent, '', this.markdown));
  };

  constructor(leaf: WorkspaceLeaf, private plugin: GithubPlugin) {
    super(leaf);
  }

  getViewType(): string { return VIEW_GITHUB; }
  getDisplayText(): string { return titleOf(this.state); }
  getIcon(): string { return 'git-pull-request'; }

  getState(): Record<string, unknown> {
    return { ...this.state };
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    this.state = parseState(state);
    this.data = null;
    this.error = '';
    // A screen change is a history step; a refresh never comes through here.
    result.history = true;
    await super.setState(state, result);
    this.draw();
    void this.load(false);
  }

  async onOpen(): Promise<void> {
    this.addChild(this.markdown);
    this.contentEl.addClass('github-view');
    this.watch = ui.watchPane(this.contentEl, () => this.draw());
    this.compact = this.watch.pane.compact;
    this.register(store.subscribe(() => void this.load(false)));
    this.draw();
    void this.load(false);
  }

  onPaneMenu(menu: Menu, source: string): void {
    const inSide = isInSidePanel(this.app, this.leaf);
    menu.addItem((i) =>
      i.setTitle(inSide ? 'Open in main area' : 'Open in right sidebar').setIcon(inSide ? 'maximize-2' : 'panel-right').onClick(() => {
        if (inSide) void openGithub(this.app, this.state).then(() => this.leaf.detach());
        else void openInSidebar(this.app, this.leaf);
      }),
    );
    super.onPaneMenu(menu, source);
  }

  onResize(): void {
    this.watch?.refresh();
  }

  onClose(): Promise<void> {
    this.watch?.stop();
    return Promise.resolve();
  }

  /** Fetches the screen's data. `force` skips the shared cache (the Refresh button). */
  async load(force = true): Promise<void> {
    const s = this.state;
    const seq = ++this.seq;
    this.loading = !this.data || force;
    if (force) this.error = '';
    if (force) this.draw();
    try {
      const ctx = ghContext(this.app, this.plugin.settings);
      const { prState, prLimit, commitLimit } = this.plugin.settings;
      const o = { force };
      let data: Data;
      if (s.screen === 'pulls') data = await store.getPulls(ctx, prState, prLimit, o);
      else if (s.screen === 'commits') data = await store.getCommits(ctx, commitLimit, o);
      else if (s.screen === 'pull') data = { kind: 'pull', data: await store.getPull(ctx, s.number!, o) };
      else data = { kind: 'commit', data: await store.getCommit(ctx, s.sha!, o) };
      if (seq !== this.seq) return;
      this.data = data;
      this.error = '';
      this.repo = repoUrl(data) || this.repo;
    } catch (e) {
      if (seq !== this.seq) return;
      this.error = (e as Error).message;
    }
    this.loading = false;
    this.draw();
  }

  private go(next: GithubState): void {
    void this.leaf.setViewState({ type: VIEW_GITHUB, active: true, state: { ...next } });
  }

  draw(): void {
    this.compact = this.watch?.pane.compact ?? this.compact;
    // A screen that is not fully drawn yet may be scrolled less far than was saved: keep the saved place then.
    if (!this.settling) for (const a of this.areas) this.scrolls.set(a.key, a.el.scrollTop);
    this.areas = [];
    this.rendering = [];
    this.settling = false;
    const el = this.contentEl;
    el.empty();
    const s = this.state;
    const isList = s.screen === 'pulls' || s.screen === 'commits';
    const data = this.data;
    const item = data && !Array.isArray(data) ? data : null;
    const list = Array.isArray(data) ? data : null;

    drawToolbar(el.createDiv({ cls: 'github-bar' }), {
      compact: this.compact,
      tabs: isList
        ? {
            active: s.screen as 'pulls' | 'commits',
            pulls: s.screen === 'pulls' ? list?.length : undefined,
            commits: s.screen === 'commits' ? list?.length : undefined,
          }
        : undefined,
      item: item ? itemToolbar(item, this.compact) : undefined,
      url: this.urlFor(item),
      go: (n) => this.go(n),
      refresh: () => void this.load(true),
    });

    const key = screenKey(s);
    let kept = this.kept.get(key);
    if (!kept) this.kept.set(key, (kept = new Map()));
    const env: ScreenEnv = {
      kept,
      compact: this.compact,
      md: this.md,
      go: (n) => this.go(n),
      retry: () => void this.load(true),
      scrollArea: (area, name) => this.trackScroll(area, `${key}:${name}`),
    };
    const body = el.createDiv({ cls: `github-body${this.compact ? ' hel-page is-compact' : ''}` });
    if (isList) body.addClass('is-scroll');
    if (this.error) return void ui.errorState(body, this.error, env.retry, { variant: 'pane' });
    if (!data) {
      if (this.loading) ui.loadingState(body, 'Loading…');
      return;
    }
    if (isList) this.trackScroll(body, `${key}:list`);
    if (item) drawItem(body, item, env);
    else if (s.screen === 'pulls') drawPulls(body, data as PullSummary[], this.plugin.settings.prState, env);
    else drawCommits(body, data as CommitSummary[], env);
    this.settle();
  }

  /** Puts the scroll places back once the markdown above them has its height. */
  private settle(): void {
    if (!this.rendering.length) return;
    this.settling = true;
    const areas = this.areas;
    void Promise.allSettled(this.rendering).then(() => {
      if (areas !== this.areas) return;
      this.settling = false;
      for (const a of areas) {
        const saved = this.scrolls.get(a.key);
        if (saved && a.el.scrollTop < saved) a.el.scrollTop = saved;
      }
    });
  }

  private trackScroll(el: HTMLElement, key: string): void {
    this.areas.push({ el, key });
    const saved = this.scrolls.get(key);
    if (saved) el.scrollTop = saved;
  }

  private urlFor(item: Item | null): string | undefined {
    const s = this.state;
    if (item?.kind === 'pull') return item.data.url;
    if (!this.repo) return undefined;
    if (s.screen === 'pulls') return `${this.repo}/pulls`;
    if (s.screen === 'commits') return `${this.repo}/commits`;
    if (s.screen === 'commit') return `${this.repo}/commit/${s.sha}`;
    return undefined;
  }
}
