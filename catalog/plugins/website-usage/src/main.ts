// Website usage: shows the sites you use and, for Reddit, the posts you open and vote on. It only reads and writes files in the
// vault's "Website Usage" folder (the browser extension writes them). It has no network access.
import { Plugin, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { USAGE_FOLDER, type UsageEvent } from '@helenite/usage-schema';
import { DEFAULT_FILTERS, dayString, daysBefore, filterPosts, insights, rangeStart, type Filters } from './aggregate';
import { toCsv, yearInReview } from './exporter';
import { UsageSettingTab } from './settings';
import { UsageStore, type FileAdapter } from './store';
import { UsageView, VIEW_TYPE, type UsageHost } from './view';

interface PluginData {
  /** Delete events older than this many days at startup; 0 keeps everything. */
  retainDays: number;
}

export default class WebsiteUsagePlugin extends Plugin implements UsageHost {
  settings: PluginData = { retainDays: 0 };

  async onload(): Promise<void> {
    const data = (await this.loadData()) as Partial<PluginData> | null;
    this.settings = { retainDays: typeof data?.retainDays === 'number' ? data.retainDays : 0 };
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new UsageView(leaf, this));
    this.addSettingTab(new UsageSettingTab(this.app, this));
    this.addRibbonIcon('bar-chart-3', 'Website usage', () => void this.openView());
    this.addCommand({ id: 'open', name: 'Open website usage', callback: () => void this.openView() });
    this.app.workspace.onLayoutReady(() => void this.prune());
  }

  store(): UsageStore {
    return new UsageStore(this.app.vault.adapter as unknown as FileAdapter);
  }

  fs(): FileAdapter {
    return this.app.vault.adapter as unknown as FileAdapter;
  }

  async setRetainDays(days: number): Promise<void> {
    this.settings.retainDays = days;
    await this.saveData(this.settings);
    await this.prune();
  }

  private async prune(): Promise<void> {
    if (this.settings.retainDays > 0) await this.store().deleteBefore(daysBefore(dayString(new Date()), this.settings.retainDays));
  }

  async openView(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    const leaf = existing ?? this.app.workspace.getLeaf('tab');
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    this.app.workspace.revealLeaf(leaf);
  }

  openSettings(): void {
    const setting = (this.app as any).setting;
    setting?.open?.();
    setting?.openTabById?.(this.manifest.id);
  }

  /** Writes "Year in review <period>" (markdown) and a CSV of the filtered posts into the Website Usage folder. */
  async exportReview(events: UsageEvent[], domain: string | null, filters: Filters): Promise<void> {
    const today = dayString(new Date());
    const f = { ...DEFAULT_FILTERS, ...filters, action: 'all' as const, sub: '' };
    const posts = filterPosts(events, domain, f, today);
    const from = rangeStart(f.range, today);
    const label = f.range === 'year' || f.range === 'all' ? today.slice(0, 4) : `${from} to ${today}`;
    const fs = this.app.vault.adapter;
    if (!(await fs.exists(USAGE_FOLDER))) await fs.mkdir(USAGE_FOLDER);
    const note = `${USAGE_FOLDER}/Year in review ${label}.md`;
    const csv = `${USAGE_FOLDER}/Posts ${label}.csv`;
    await fs.write(note, yearInReview(label, posts, insights(events, domain, f, today)));
    await fs.write(csv, toCsv(posts));
    ui.notice(`Wrote ${note} and ${csv}.`);
  }
}
