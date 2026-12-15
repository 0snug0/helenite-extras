// Agents: the session box, the cards an agent asks with, its settings, the manager and the inbox.
import { openSettings, SETTINGS_PANES } from '../studio.mjs';
import { seedQueue } from './ship.mjs';

async function manager(s) {
  await s.command('agents:open-manager');
  await s.sleep(1500);
}

const settings = (name, tab) => ({
  name: `agents/${name}`,
  async run(s, n) {
    const page = await openSettings(s, tab, 'You');
    await s.shot(n, { page, of: SETTINGS_PANES });
  },
});

export const agents = [
  {
    name: 'agents/new-session',
    async run(s, n) {
      await s.command('terminal:new-session');
      await s.sleep(2000);
      await s.shot(n, { of: ['.mod-bottom-split, .hel-bottom-split, .mod-bottom-panel'] });
    },
  },
  {
    name: 'agents/permission-card',
    async run(s, n) {
      await s.note('Sessions/Permission.md');
      await s.sleep(1500);
      await s.click('.mod-root [data-ask-card] .hel-split-button button + button, .mod-root [data-ask-card] button[aria-haspopup]');
      await s.shot(n, { of: ['.mod-root [data-ask-card]', '.menu'], pad: 12 });
    },
  },
  settings('claude-harnesses', 'Claude & harnesses'),
  settings('setup-settings', 'Setup'),
  {
    name: 'agents/manager',
    async run(s, n) {
      await manager(s);
      await s.shot(n, { of: ['.mod-root .workspace-leaf.mod-active'] });
    },
  },
  {
    name: 'agents/triggers',
    async run(s, n) {
      await manager(s);
      await s.click('.mod-root .hel-list-row, .mod-root [role=button]', 'Garden helper');
      await s.sleep(1500);
      // Editing a shared agent offers a copy for this vault; the copy opens in the editor.
      await s.click('.mod-root [aria-label="Edit agent"]');
      await s.sleep(1500);
      await s.click('.mod-root button', 'Copy for this vault');
      await s.sleep(2000);
      await s.click('.mod-root [aria-label="Edit agent"]');
      await s.sleep(1500);
      // The copy starts with no triggers: add the two the page talks about.
      const toTriggers = () => s.eval(() => {
        // The agent's own triggers, not the palette's list of them (the first heading of that name).
        [...document.querySelectorAll('.mod-root .hel-card-title, .mod-root h2, .mod-root h3, .mod-root h4')].find((e) => e.textContent === 'Triggers').scrollIntoView({ block: 'start' });
      });
      for (const kind of ['On schedule', 'File in its project']) {
        await toTriggers();
        await s.eval(() => [...document.querySelectorAll('.mod-root button')].find((b) => b.textContent === 'Add' && b.closest('.hel-card, section')?.textContent.startsWith('Triggers'))?.click());
        await s.sleep(500);
        await s.click('.menu .menu-item, [role=menuitem]', kind);
      }
      await toTriggers();
      await s.sleep(800);
      await s.shot(n, { of: ['.mod-root .workspace-leaf.mod-active'] });
    },
  },
  {
    name: 'agents/inbox',
    sides: { right: true },
    async run(s, n) {
      await seedQueue(s);
      await s.command('agent-inbox:open');
      await s.sleep(2000);
      await s.shot(n, { of: ['.mod-right-split'] });
    },
  },
  {
    name: 'agents/review-card',
    async run(s, n) {
      await s.note('Sessions/Design review.md');
      await s.sleep(2500);
      await s.shot(n, { of: ['.mod-root [data-ask-card]'], pad: 12 });
    },
  },
];
