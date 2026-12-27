// Get started: the first-run wizard, the new and convert project dialogs, the rail, a note and the plugin trust prompt.

const DIALOG = ['.hel-modal', '.modal'];
const WIZARD = ['.mod-root .workspace-leaf.mod-active'];

export const start = [
  {
    name: 'start/setup-wizard',
    fresh: true,
    keepLayout: true,
    async run(s, n) {
      await s.shot(n, { of: WIZARD });
    },
  },
  {
    name: 'start/setup-agent-tools',
    fresh: true,
    keepLayout: true,
    async run(s, n) {
      await s.command('setup:agent-tools');
      await s.sleep(5000);
      await s.shot(n, { of: WIZARD });
    },
  },
  {
    name: 'start/new-vault',
    async run(s, n) {
      await s.command('setup:new-vault');
      await s.sleep(1500);
      await s.shot(n, { of: ['.mod-root .workspace-leaf.mod-active'] });
    },
  },
  {
    name: 'start/convert-obsidian',
    async run(s, n) {
      await s.command('importer:import-vault');
      await s.page.waitFor('[data-import-review]');
      await s.sleep(800);
      await s.shot(n, { of: DIALOG });
    },
  },
  {
    name: 'start/rail',
    async run(s, n) {
      await s.shot(n, { of: ['.workspace-ribbon.mod-left'] });
    },
  },
  {
    name: 'start/live-preview',
    async run(s, n) {
      await s.note('Welcome.md', 'live');
      await s.shot(n, { of: ['.mod-root .workspace-leaf.mod-active'] });
    },
  },
  {
    name: 'start/trust-prompt',
    async run(s, n) {
      // A project that turns on its own plugin waits for your yes on a card in Settings.
      await s.eval(() => void window.app.plugins.enablePluginAndSave('word-goal'));
      await s.sleep(1500);
      await s.command('app:open-settings');
      const page = await s.target((t) => t.type === 'page' && t.title === 'Settings');
      await s.size(1100, 720, page);
      await page.waitFor('.hel-approval-cards', 'word-goal');
      await s.shot(n, { page, of: ['.hel-approval-cards'], pad: 12 });
    },
  },
];
