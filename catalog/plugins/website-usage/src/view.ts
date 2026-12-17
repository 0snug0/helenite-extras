// The "Website usage" view. Which page shows is view state, so Back and Forward walk overview, site and insights.
import { ItemView, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { DEFAULT_CONFIG, type UsageConfig, type UsageEvent } from '@helenite/usage-schema';
import { DEFAULT_FILTERS, dayString, type Filters } from './aggregate';
import { drawInsights, drawOverview, drawSite, header, type PageHost } from './pages';
import { loadLearn, type LearnInfo } from './learn/info';
import { drawLearning, drawReview, type LearnHost } from './learn/pages';
import { ProfileStore } from './learn/profile';
import type { FileAdapter, UsageStore } from './store';

export const VIEW_TYPE = 'website-usage';
type Page = 'overview' | 'site' | 'insights' | 'learn' | 'review';
const PAGES: Page[] = ['site', 'insights', 'learn', 'review'];

export interface UsageHost {
  store(): UsageStore;
  fs(): FileAdapter;
  openSettings(): void;
  exportReview(events: UsageEvent[], domain: string | null, filters: Filters): Promise<void>;
}

export class UsageView extends ItemView implements PageHost, LearnHost {
  private page: Page = 'overview';
  private domain = '';
  events: UsageEvent[] = [];
  config: UsageConfig = { ...DEFAULT_CONFIG };
  learn = new Map<string, LearnInfo>();
  header = header;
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
    this.page = PAGES.includes(state?.page) ? state.page : 'overview';
    this.domain = this.page !== 'overview' && this.page !== 'insights' && typeof state?.domain === 'string' ? state.domain : '';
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
      const l = await loadLearn(this.host.store(), this.profiles(), r.config);
      const sig = (m: Map<string, LearnInfo>) => [...m].map(([d, i]) => `${d}:${i.phase}:${i.progress?.count ?? 0}:${i.profile?.fields.map((f) => +f.enabled).join('') ?? ''}`).join('|');
      const same = this.loaded && r.events.length === this.events.length && l.config.updated === this.config.updated && l.config.paused === this.config.paused && sig(l.info) === sig(this.learn);
      this.events = r.events;
      this.config = l.config;
      this.learn = l.info;
      this.hasData = r.hasData;
      this.loaded = true;
      if (!same) this.draw();
    } catch (e) {
      ui.notice(`Could not read Website Usage: ${e instanceof Error ? e.message : String(e)}`, { kind: 'error' });
    }
  }

  private profiles(): ProfileStore {
    return new ProfileStore(this.host.fs());
  }

  private async saveConfig(patch: Partial<UsageConfig>): Promise<void> {
    this.config = await this.host.store().saveConfig({ ...this.config, ...patch });
  }

  /** Asks the extension to hand over what it has and review it. */
  async stopLearning(domain: string): Promise<void> {
    await this.saveConfig({ learnStop: [...new Set([...this.config.learnStop, domain])] });
    ui.notice('Stopping. The extension hands the samples over within a minute.');
  }

  /** Discards samples or a profile and takes the site off the learn list. */
  async discardLearning(domain: string): Promise<void> {
    const ok = await ui.confirm(this.app, { title: `Discard learning for ${domain}`, message: 'Delete the samples or the learned profile for this site? Nothing is recorded for it afterwards.', action: 'Discard', danger: true });
    if (!ok) return;
    await this.saveConfig({ learnSites: this.config.learnSites.filter((d) => d !== domain), learnStop: this.config.learnStop.filter((d) => d !== domain) });
    await this.profiles().discard(domain);
    await this.reload();
    this.go({ page: 'overview' });
  }

  async toggleField(domain: string, key: string, enabled: boolean): Promise<void> {
    await this.profiles().toggle(domain, key, enabled);
    await this.reload();
  }

  async startRecording(domain: string): Promise<void> {
    await this.profiles().start(domain);
    await this.reload();
    this.go({ page: 'site', domain });
  }

  /** Deletes the profile and starts sampling again. */
  async relearn(domain: string): Promise<void> {
    const ok = await ui.confirm(this.app, { title: `Relearn ${domain}`, message: 'Delete the learned profile and collect samples again? Recorded pages are kept.', action: 'Relearn' });
    if (!ok) return;
    await this.profiles().discard(domain);
    await this.saveConfig({ learnSites: [...new Set([...this.config.learnSites, domain])], learnStop: this.config.learnStop.filter((d) => d !== domain) });
    await this.reload();
    this.go({ page: 'learn', domain });
  }

  async deleteProfile(domain: string): Promise<void> {
    const ok = await ui.confirm(this.app, { title: `Delete ${domain} profile`, message: 'Stop recording pages for this site and delete its learned profile? Recorded pages are kept.', action: 'Delete', danger: true });
    if (!ok) return;
    await this.profiles().discard(domain);
    await this.reload();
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

  /** The learn pages draw by the site's real phase, so a stale history entry still shows the right screen. */
  private drawLearn(el: HTMLElement): void {
    const info = this.learn.get(this.domain);
    if (!info) drawOverview(el, this, this.hasData);
    else if (info.phase === 'learning') drawLearning(el, this, this.domain, info);
    else if (info.phase === 'review' && info.profile) drawReview(el, this, this.domain, info.profile);
    else drawSite(el, this, this.domain);
  }

  /** Draws the current page, keeping the scroll position. */
  private draw(): void {
    const scroller = this.contentEl;
    const top = scroller.scrollTop;
    scroller.empty();
    if (!this.loaded) ui.loadingState(scroller);
    else if (this.page === 'site' && this.domain) drawSite(scroller, this, this.domain);
    else if (this.page === 'insights') drawInsights(scroller, this);
    else if ((this.page === 'learn' || this.page === 'review') && this.domain) this.drawLearn(scroller);
    else drawOverview(scroller, this, this.hasData);
    scroller.scrollTop = top;
  }
}
