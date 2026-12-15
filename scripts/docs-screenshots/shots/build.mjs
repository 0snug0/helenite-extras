// Build: an app's permission prompt, Plugin Studio's check, publishing and the Community Hub.
import { appClick, appFrame, openSettings, SETTINGS_PANES } from '../studio.mjs';

const DIALOG = ['.hel-modal', '.modal'];
const APP = ['.mod-root .workspace-leaf.mod-active'];

async function openApp(s, appId) {
  await s.eval((id) => void window.app.workspace.getLeaf(false).setViewState({ type: 'helenite-app', state: { appId: id }, active: true }), appId);
  await s.sleep(3000);
}

/** Answers the first-open question of an app in the throwaway vault, so its pages can be shown. */
async function allow(s) {
  if (await s.page.box('.hel-modal button, .modal button', 'Allow')) await s.click('.hel-modal button, .modal button', 'Allow');
  await s.sleep(5000);
}

export const build = [
  {
    name: 'build/permission-prompt',
    async run(s, n) {
      await openApp(s, 'community-hub');
      await s.page.waitFor('.hel-modal, .modal', 'Allow Community Hub');
      await s.shot(n, { of: DIALOG });
      // Answered in the throwaway vault, so the next shot can show the app (Escape would be a "no").
      await s.click('.hel-modal button, .modal button', 'Allow');
    },
  },
  {
    name: 'build/community-hub-entry',
    async run(s, n) {
      await openApp(s, 'community-hub');
      await allow(s);
      const frame = await appFrame(s, 'Kanban');
      await appClick(frame, 'Kanban');
      frame.close();
      await s.shot(n, { of: APP });
    },
  },
  {
    name: 'build/plugin-studio-check',
    async run(s, n) {
      await openApp(s, 'plugin-studio');
      await allow(s);
      const frame = await appFrame(s, 'Examples');
      await appClick(frame, 'Check');
      await s.sleep(2000);
      frame.close();
      await s.shot(n, { of: APP });
    },
  },
  {
    name: 'build/design-system',
    async run(s, n) {
      await openApp(s, 'design-system');
      await allow(s);
      await s.shot(n, { of: APP });
    },
  },
  {
    name: 'build/publishing-people',
    async run(s, n) {
      const page = await openSettings(s, 'Publishing');
      await page.eval(() => [...document.querySelectorAll('.setting-item-name, .setting-item-heading')].find((e) => e.textContent.trim() === 'People').scrollIntoView({ block: 'start' }));
      await s.sleep(800);
      await s.shot(n, { page, of: SETTINGS_PANES });
    },
  },
  {
    name: 'build/publishing',
    async run(s, n) {
      const page = await openSettings(s, 'Publishing');
      // The settings window may still be scrolled from the People shot.
      await page.eval(() => document.querySelectorAll('.modal *').forEach((e) => e.scrollTop && (e.scrollTop = 0)));
      await s.sleep(800);
      await s.shot(n, { page, of: SETTINGS_PANES });
    },
  },
];
