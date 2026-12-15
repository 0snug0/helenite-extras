import { openSettings, SETTINGS_PANES } from '../studio.mjs';

const settings = (name, tab, scope = 'This project') => ({
  name: `write/${name}`,
  async run(s, n) {
    const page = await openSettings(s, tab, scope);
    await s.shot(n, { page, of: SETTINGS_PANES });
  },
});

export const write = [
  {
    name: 'write/workspace',
    sides: { left: true, right: true },
    async run(s, n) {
      await s.command('file-explorer:open');
      await s.note('Projects/Spring planting.md', 'preview');
      await s.eval(async () => {
        const ws = window.app.workspace;
        const first = ws.getMostRecentLeaf();
        await ws.getLeaf('split').openFile(window.app.vault.getAbstractFileByPath('Projects/Soil.md'), { state: { mode: 'preview' } });
        await window.app.commands.executeCommandById('properties:open');
        // The Properties panel follows the active note.
        ws.setActiveLeaf(first, { focus: true });
      });
      await s.sleep(1500);
      await s.shot(n);
    },
  },
  {
    name: 'write/address-bar',
    sides: { left: true },
    async run(s, n) {
      await s.command('workspace:focus-address');
      await s.page.type('s');
      await s.sleep(1200);
      await s.shot(n, { of: ['.hel-omnibox-popover, .hel-popover', '.view-header'] });
    },
  },
  {
    name: 'write/command-palette',
    async run(s, n) {
      await s.command('command-palette:open');
      await s.shot(n, { of: ['.hel-omnibox-popover, .hel-popover', '.view-header'] });
    },
  },
  {
    name: 'write/hotkeys',
    async run(s, n) {
      const page = await openSettings(s, 'Hotkeys');
      await page.click('.setting-item-control [aria-label="Customize this hotkey"]');
      await s.shot(n, { page, of: SETTINGS_PANES });
    },
  },
  settings('appearance', 'Appearance'),
  settings('settings-general', 'General'),
  settings('settings-plugins', 'Plugins'),
  {
    name: 'write/vault-menu',
    async run(s, n) {
      await s.click('.side-dock-ribbon .hel-vault, .workspace-ribbon [aria-label*="Field Notes"]', undefined, 'right');
      await s.shot(n, { of: ['.menu', '.workspace-ribbon'] });
    },
  },
  {
    name: 'write/live-preview-reading',
    async run(s, n) {
      // The sidebar the last shot opened takes a moment to close.
      await s.sleep(1500);
      await s.note('Projects/Spring planting.md', 'live');
      await s.eval(async () => {
        await window.app.workspace.getLeaf('split').openFile(window.app.vault.getAbstractFileByPath('Projects/Spring planting.md'), { state: { mode: 'preview' } });
      });
      await s.sleep(1500);
      await s.shot(n, { of: ['.mod-root'] });
    },
  },
  {
    name: 'write/properties',
    sides: { right: true },
    async run(s, n) {
      await s.note('Projects/Spring planting.md', 'live');
      await s.command('properties:open');
      await s.click('.mod-right-split [data-property-key="status"] .metadata-property-icon, .mod-right-split .metadata-property-icon');
      await s.shot(n, { of: ['.mod-right-split .view-content', '.menu'] });
    },
  },
  {
    name: 'write/latest-files',
    sides: { left: true },
    async run(s, n) {
      for (const f of ['Journal/Monday.md', 'Projects/Soil.md', 'Welcome.md', 'Projects/Spring planting.md']) await s.note(f);
      await s.command('latest-files:open');
      await s.shot(n, { of: ['.mod-left-split'] });
    },
  },
  {
    name: 'write/data-formatted',
    async run(s, n) {
      await s.eval(() => window.app.workspace.getLeaf(false).openFile(window.app.vault.getAbstractFileByPath('Data/seeds.yaml')));
      await s.sleep(1500);
      await s.shot(n, { of: ['.mod-root .workspace-leaf.mod-active'] });
    },
  },
  {
    name: 'write/data-source',
    async run(s, n) {
      await s.eval(() => window.app.workspace.getLeaf(false).openFile(window.app.vault.getAbstractFileByPath('Data/seeds.yaml')));
      await s.sleep(1500);
      await s.click('.mod-root .view-header button, .mod-root .view-content button, .mod-root [role=tab]', 'Source');
      await s.shot(n, { of: ['.mod-root .workspace-leaf.mod-active'] });
    },
  },
  {
    name: 'write/community-plugins',
    async run(s, n) {
      await s.command('plugin-browser:open');
      await s.sleep(6000);
      await s.shot(n, { of: ['.mod-root .workspace-leaf.mod-active'] });
    },
  },
];
