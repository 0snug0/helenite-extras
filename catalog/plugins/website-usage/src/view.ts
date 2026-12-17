// The "Website usage" view. Which page shows is view state, so Back and Forward walk overview, site and insights.
import { ItemView, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { DEFAULT_CONFIG, type UsageConfig, type UsageEvent } from '@helenite/usage-schema';
import { DEFAULT_FILTERS, dayString, type Filters } from './aggregate';
import { drawInsights, drawOverview, drawSite, type PageHost } from './pages';
import type { UsageStore } from './store';

export const VIEW_TYPE = 'website-usage';
type Page = 'overview' | 'site' | 'insights';

export interface UsageHost {
  store(): UsageStore;
  openSettings(): void;
  exportReview(events: UsageEvent[], domain: string | null, filters: Filters): Promise<void>;
}

export class UsageView extends ItemView implements PageHost {
  private page: Page = 'overview';
  private domain = '';
  events: UsageEvent[] = [];
  config: UsageConfig = { ...DEFAULT_CONFIG };
  filters: Filters = { ...DEFAULT_FILTERS };
  private hasData = false;
  private loaded = false;
  private timer = 0;

  constructor(leaf: WorkspaceLeaf, private host: UsageHost) {
    super(leaf);
  }

  get today(): string {
    return dayString(new Date());
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Website usage';
  }
  getIcon(): string {
    return 'bar-chart-3';
  }

  getState(): Record<string, unknown> {
    return { page: this.page, domain: this.domain };
  }

  async setState(state: any, result: ViewStateResult): Promise<void> {
    this.page = state?.page === 'site' || state?.page === 'insights' ? state.page : 'overview';
    this.domain = this.page === 'site' && typeof state?.domain === 'string' ? state.domain : '';
    this.draw();
    result.history = true;
    await super.setState(state, result);
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('website-usage-view', 'hel-page');
    this.draw();
    await this.reload();
    // The extension writes files from outside Helenite, so look again now and then and when the tab is shown.
    this.registerInterval((this.timer = window.setInterval(() => void this.reload(), 30_000)));
    this.registerEvent(this.app.workspace.on('active-leaf-change', (l) => l === this.leaf && void this.reload()));
  }

  onResize(): void {
    // Parts lay themselves out from the view's width; nothing to redraw.
  }

  async reload(): Promise<void> {
    try {
      const r = await this.host.store().load();
      const same = this.loaded && r.events.length === this.events.length && r.config.updated === this.config.updated && r.config.paused === this.config.paused;
      this.events = r.events;
      this.config = r.config;
      this.hasData = r.hasData;
      this.loaded = true;
      if (!same) this.draw();
    } catch (e) {
      ui.notice(`Could not read Website Usage: ${e instanceof Error ? e.message : String(e)}`, { kind: 'error' });
    }
  }

  go(state: { page: Page; domain?: string }): void {
    void this.leaf.setViewState({ type: VIEW_TYPE, state });
  }

  setFilters(next: Partial<Filters>): void {
    this.filters = { ...this.filters, ...next };
    this.draw();
  }

  async togglePause(): Promise<void> {
    this.config = await this.host.store().saveConfig({ ...this.config, paused: !this.config.paused });
    this.draw();
  }

  openSettings(): void {
    this.host.openSettings();
  }

  async deleteSite(domain: string): Promise<void> {
    const ok = await ui.confirm(this.app, { title: `Delete ${domain} data`, message: `Delete everything recorded for ${domain}? This removes it from the files in the Website Usage folder and cannot be undone.`, action: 'Delete', danger: true });
    if (!ok) return;
    await this.host.store().deleteSite(domain);
    await this.reload();
    this.go({ page: 'overview' });
  }

  exportReview(domain: string | null): void {
    void this.host.exportReview(this.events, domain, this.filters);
  }

  /** Draws the current page, keeping the scroll position. */
  private draw(): void {
    const scroller = this.contentEl;
    const top = scroller.scrollTop;
    scroller.empty();
    if (!this.loaded) ui.loadingState(scroller);
    else if (this.page === 'site' && this.domain) drawSite(scroller, this, this.domain);
    else if (this.page === 'insights') drawInsights(scroller, this);
    else drawOverview(scroller, this, this.hasData);
    scroller.scrollTop = top;
  }
}
