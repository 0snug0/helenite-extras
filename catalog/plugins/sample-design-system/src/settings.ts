// The settings tab: every `ui.settings` part.
import { PluginSettingTab, type App } from 'obsidian';
import { ui } from 'helenite';
import { count } from './data';
import { itemTable } from './item-parts';
import type SampleDesignSystemPlugin from './main';

export class SampleSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: SampleDesignSystemPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { plugin } = this;
    const el = this.containerEl;
    el.empty();
    const items = ui.settings.section(el, 'Items');
    const manage = ui.settings.subpageRow(this.app, items, {
      name: 'Manage items',
      desc: count(plugin.data.items.length, 'item'),
      title: 'Items',
      // The tab stays drawn under the sub-page, so a change there updates this row too.
      render: (page) => this.renderItems(page, () => manage.setDesc(count(plugin.data.items.length, 'item'))),
    });
    ui.settings.summaryRow(items, {
      name: 'About this sample', desc: 'Where to see every part.', chevron: true,
      onClick: () => ui.settings.openSubpage(this.app, 'About this sample', (page) => {
        ui.callout(page, { tone: 'info', text: 'The component ribbon icon, or the command “Show design-system parts”, opens a tab with every part.' });
      }),
    });
    const lines = new ui.settings.row(items)
      .setName('Two-line rows')
      .setDesc('Show details under each item.')
      .addToggle((t) => t.setValue(plugin.data.density === 'detailed').onChange((on) => {
        plugin.data.density = on ? 'detailed' : 'compact';
        void plugin.save();
      }));
    // Names the saved key, so a project may set this row for itself.
    ui.settings.saves(lines, plugin, 'density', 'compact');
    new ui.settings.row(items)
      .setName('Sync')
      .setDesc('Not available in this sample.')
      .addDropdown((d) => d.addOption('off', 'Off'))
      .setDisabled(true);

    const access = ui.settings.section(el, 'Access', { desc: 'Demo values: nothing is shared.' });
    const card = ui.settings.card(access, { name: 'Item sync', desc: 'sample', icon: 'refresh-cw', status: { text: 'Not connected', tone: 'warning' } });
    ui.action(card.head.controlEl, 'reconnect', { onClick: () => card.setStatus({ text: 'Connected', tone: 'success' }) });
    ui.settings.vaultScope(card.body, {
      value: plugin.data.scope,
      vaults: [{ id: 'work', name: 'Work' }, { id: 'notes', name: 'Notes' }, { id: 'old', name: 'Archive', disabled: 'Closed project' }],
      confirmAll: () => ui.confirm(this.app, { title: 'Allow all projects', message: 'Let every project use item sync?', action: 'Allow all' }),
      onChange: (scope) => {
        plugin.data.scope = scope;
        void plugin.save();
      },
    });

    this.renderProjects(ui.settings.section(el, 'Projects', { desc: 'Demo values: nothing is saved.' }));

    // Do not copy this: the bar is retired. The line goes once the Helenite that draws nothing for it is out (HELENITE-790).
    // hel-ignore projects: tests of the Helenite before that one still look for the bar
    ui.settings.scopeBar(el, { editingDefaults: false, onChange: () => {} });
  }

  /** The two parts that say which project. `?.`: a Helenite from before December 2026 does not have them. */
  private renderProjects(rows: HTMLElement): void {
    const filter = new ui.settings.row(rows).setName('Project filter').setDesc('First in the header of a page that holds more than one project.');
    const drawFilter = (value: 'this' | 'all'): void => {
      filter.controlEl.empty();
      ui.projectFilter?.(filter.controlEl, { project: 'Garden', value, onChange: drawFilter });
    };
    drawFilter('this');

    // A plugin's own settings need no code for this: tag their keys in the manifest's `helenite.settings`.
    const sort = new ui.settings.row(rows)
      .setName('Sort by')
      .setDesc('The folder icon sets this row for one project only.')
      .addDropdown((d) => d.addOptions({ name: 'Name', due: 'Due date' }));
    const here = ui.settings.onlyHere?.(sort, { project: 'Garden', on: true, all: 'Name', onChange: (on) => here?.update({ on, all: 'Name' }) });
  }

  private renderItems(page: HTMLElement, onChange: () => void): void {
    // Nothing else redraws the table: after a delete it takes the new rows, and the sub-page stays open.
    const table = itemTable(page, this.plugin, this.plugin.data.items, () => {
      table.setRows(this.plugin.data.items);
      onChange();
    });
  }
}
