// The settings tab: one switch, and two rows that only matter while it is on.
import { PluginSettingTab, type App } from 'obsidian';
import { ui } from 'helenite';
import { DURATIONS } from './rules';
import type DoneAlertsPlugin from './main';

export class DoneAlertsSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: DoneAlertsPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { plugin } = this;
    const el = this.containerEl;
    el.empty();
    const main = new ui.settings.row(el)
      .setName('Tell me when a session finishes')
      .setDesc('A notification on your Mac, while Helenite is not in front. Click it to open the session.');
    // Siblings of the switch, not wrapped, so the rows keep their dividers.
    const more: HTMLElement[] = [];
    const show = (on: boolean) => more.forEach((row) => row.toggle(on));
    main.addToggle((t) => {
      t.toggleEl.setAttribute('aria-label', 'Tell me when a session finishes');
      t.setValue(plugin.settings.enabled).onChange((on) => {
        show(on);
        void plugin.change({ enabled: on });
      });
    });
    const after = new ui.settings.row(el)
      .setName('Only after it worked for')
      .setDesc('Short answers do not notify you.')
      .addDropdown((d) => {
        d.selectEl.setAttribute('aria-label', 'Only after it worked for');
        d.addOptions(DURATIONS).setValue(String(plugin.settings.minMinutes)).onChange((v) => void plugin.change({ minMinutes: Number(v) }));
      });
    const agents = new ui.settings.row(el)
      .setName('Sessions agents start, too')
      .setDesc('Scheduled runs and other sessions you did not start. Work queue tickets are never included.')
      .addToggle((t) => {
        t.toggleEl.setAttribute('aria-label', 'Sessions agents start, too');
        t.setValue(plugin.settings.agents).onChange((on) => void plugin.change({ agents: on }));
      });
    more.push(after.settingEl, agents.settingEl);
    show(plugin.settings.enabled);
  }
}
