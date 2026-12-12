// The `github-widget` view: a small card for the right side panel. It draws the largest size that fits its height.
import { ItemView, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import type GithubPlugin from '../main';
import { openGithub } from '../nav';
import { store } from '../store';
import { drawWidget, type WidgetTab } from './draw';
import { loadWidget } from './load';
import { pickSize, type WidgetSize } from './size';

export const VIEW_WIDGET = 'github-widget';

export class GithubWidgetView extends ItemView {
  private tab: WidgetTab = 'pulls';
  private size: WidgetSize = 'small';
  private seq = 0;
  private error = '';
  private observer: ResizeObserver | null = null;

  constructor(leaf: WorkspaceLeaf, private plugin: GithubPlugin) {
    super(leaf);
  }

  getViewType(): string { return VIEW_WIDGET; }
  getDisplayText(): string { return 'GitHub'; }
  getIcon(): string { return 'git-pull-request'; }

  getState(): Record<string, unknown> {
    return { tab: this.tab };
  }

  /** The tab is saved with the layout but is not a screen: it never adds a Back step. */
  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const t = (state as { tab?: unknown } | null)?.tab;
    this.tab = t === 'commits' ? 'commits' : 'pulls';
    await super.setState(state, result);
    void this.render();
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('github-widget-pane');
    this.observer = new ResizeObserver(() => {
      const size = pickSize(this.contentEl.clientHeight);
      if (size !== this.size) void this.render();
    });
    this.observer.observe(this.contentEl);
    this.register(store.subscribe(() => void this.render()));
    await this.render();
  }

  onClose(): Promise<void> {
    this.observer?.disconnect();
    return Promise.resolve();
  }

  async render(force = false): Promise<void> {
    const seq = ++this.seq;
    this.size = pickSize(this.contentEl.clientHeight);
    const { settings } = this.plugin;
    const size = this.size;
    try {
      const data = await loadWidget(this.app, settings, size, settings.prState, this.tab, force);
      if (seq !== this.seq) return;
      this.error = '';
      this.contentEl.empty();
      drawWidget(this.contentEl, data, {
        size,
        tab: this.tab,
        state: settings.prState,
        open: (s) => void openGithub(this.app, s),
        setTab: (tab) => {
          this.tab = tab;
          void this.render();
        },
      });
    } catch (e) {
      if (seq !== this.seq) return;
      this.error = (e as Error).message;
      this.contentEl.empty();
      ui.errorState(this.contentEl, this.error, () => void this.render(true), { variant: 'pane' });
    }
  }
}
