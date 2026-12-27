// Settings tab: recording controls (written to _config.json for the extension), data deletion, and the setup steps.
import { PluginSettingTab, type App } from 'obsidian';
import { ui } from 'helenite';
import { normalizeDomain } from '@helenite/usage-schema';
import type WebsiteUsagePlugin from './main';

export const RETAIN_OPTIONS: Record<string, string> = { '0': 'Never', '90': '90 days', '180': '180 days', '365': '1 year' };

export class UsageSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: WebsiteUsagePlugin) {
    super(app, plugin);
  }

  display(): void {
    void this.draw();
  }

  private async draw(): Promise<void> {
    const el = this.containerEl;
    const config = await this.plugin.store().loadConfig();
    const top = el.scrollTop;
    el.empty();
    const save = async (patch: Partial<typeof config>) => {
      await this.plugin.store().saveConfig({ ...config, ...patch });
      await this.draw();
    };

    const rec = ui.settings.section(el, 'Recording');
    new ui.settings.row(rec).setName('Pause recording').setDesc('Nothing is written while paused.').addToggle((t) => t.setValue(config.paused).onChange((v) => void save({ paused: v })));
    this.siteList(rec, 'Keep path and title for', 'Other sites record only the domain and active time.', config.detailSites, (list) => save({ detailSites: list }));
    this.siteList(rec, 'Never record', 'These sites write nothing, not even a domain.', config.neverSites, (list) => save({ neverSites: list }));

    const data = ui.settings.section(el, 'Data');
    new ui.settings.row(data)
      .setName('Delete older than')
      .setDesc('Checked each time Helenite starts. Never keeps everything.')
      .addDropdown((d) => d.addOptions(RETAIN_OPTIONS).setValue(String(this.plugin.settings.retainDays)).onChange((v) => void this.plugin.setRetainDays(Number(v))));
    const del = new ui.settings.row(data).setName('Delete all usage data').setDesc('Removes every recorded event from the files in the folder.');
    ui.button(del.controlEl, { text: 'Delete…', variant: 'danger', onClick: () => this.deleteAll() });

    const setup = ui.settings.section(el, 'Set up the extension');
    for (const [i, step] of ['Install the Helenite usage tracker extension in Chrome (load it unpacked from browser-extensions/usage-tracker/dist).', 'Open its options and pick this project\'s “Website Usage” folder when Chrome asks.', 'Browse as usual. This page and the Website usage view fill in as events are written.'].entries()) {
      new ui.settings.row(setup).setName(`${i + 1}. ${step}`);
    }
    el.scrollTop = top;
  }

  /** A row listing sites as removable chips, with a text box to add one. */
  private siteList(parent: HTMLElement, name: string, desc: string, sites: string[], save: (list: string[]) => Promise<void>): void {
    const row = new ui.settings.row(parent).setName(name).setDesc(desc);
    const chips = row.controlEl.createDiv({ cls: 'website-usage-filters' });
    for (const s of sites) ui.chip(chips, s, { onRemove: () => void save(sites.filter((x) => x !== s)) });
    row.addText((t) => {
      t.setPlaceholder('example.com');
      t.inputEl.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key !== 'Enter') return;
        const d = normalizeDomain(t.getValue());
        if (d && !sites.includes(d)) void save([...sites, d]);
        else ui.notice('Enter a site such as example.com.', { kind: 'error' });
      });
    });
  }

  private async deleteAll(): Promise<void> {
    const ok = await ui.confirm(this.app, { title: 'Delete all usage data', message: 'Delete every recorded event? This cannot be undone.', action: 'Delete', danger: true });
    if (!ok) return;
    const n = await this.plugin.store().deleteAll();
    ui.notice(`Deleted ${n} events.`);
  }
}
