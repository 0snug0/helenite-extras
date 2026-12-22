// The steps of the `reactive` video: the same app as a tab, a side panel (wide, then narrow) and a note, moved with real
// mouse events.
import { listTargets, Page } from '../docs-screenshots/cdp.mjs';
import { Film } from './film.mjs';
import { APP_ID, NOTE } from './vault.mjs';

const WIDE_SIDE = 450;
const NARROW_SIDE = 300;
const TAB = '.workspace-tab-header';
const TAB_NAME = 'Reading tracker';
const FILTER = '[aria-label="Filter"]';

const middle = (b) => [b.x + b.width / 2, b.y + b.height / 2];

/** The window before the first frame: the tracker and a note as tabs, and an open side panel. */
export async function arrange(s) {
  await s.reset({ right: true });
  await s.eval(async (appId, note, width) => {
    const ws = window.app.workspace;
    ws.rightSplit.setSize(width);
    const first = ws.getLeaf(false);
    await first.setViewState({ type: 'markdown', state: { file: note, mode: 'source', source: false } });
    first.view.editor.setCursor(first.view.editor.lastLine(), 0);
    const leaf = ws.getLeaf('tab');
    await leaf.setViewState({ type: 'helenite-app', state: { appId }, active: true });
  }, APP_ID, NOTE, WIDE_SIDE);
  // The app asks for its one permission when it first opens; this vault is made up, so the script says yes.
  await s.click('.hel-modal button, .modal button', 'Allow');
  await s.sleep(3000);
}

/** The divider of the open side panel: the one handle in it that has a width. */
const divider = (s) => s.eval(() => {
  const r = [...document.querySelectorAll('.mod-right-split .workspace-leaf-resize-handle')].map((h) => h.getBoundingClientRect()).find((b) => b.width && b.height);
  return { x: r.x + r.width / 2, y: r.y + r.height * 0.6 };
});

/** The app's own frame showing `selector`. A sandboxed frame gets no mouse events from the window: clicks go to it. */
async function frameWith(s, selector) {
  for (const target of (await listTargets(s.port)).filter((t) => t.url.startsWith('helenite-app:'))) {
    const frame = await Page.connect(target);
    if (await frame.box(selector)) return frame;
    frame.close();
  }
  throw new Error(`no app frame shows ${selector}`);
}

async function drag(film, from, to, ms) {
  await film.glide(...from, 500);
  await film.press();
  await film.hold(130);
  await film.glide(...to, ms);
  await film.hold(200);
  await film.release();
}

export async function shoot(s, dir) {
  const { page } = s;
  const film = new Film(page, dir);
  await film.start(640, 470);
  await s.sleep(800);

  await film.caption('A reading tracker in a tab: a table');
  await film.hold(1100);

  await film.caption('Drag the tab to the side panel: a list');
  const panel = await page.box('.mod-right-split .workspace-tab-header-container');
  await drag(film, middle(await page.box(TAB, TAB_NAME)), [panel.x + 110, panel.y + panel.height / 2], 1000);
  await film.hold(1000);

  await film.caption('Drag it narrower: the filters move behind a button');
  const edge = await divider(s);
  await drag(film, [edge.x, edge.y], [edge.x + WIDE_SIDE - NARROW_SIDE, edge.y], 900);
  await film.hold(300);
  const pane = await page.waitFor('.mod-right-split .helenite-app-frame');
  const app = await frameWith(s, FILTER);
  const [x, y] = middle(await app.box(FILTER));
  await film.glide(pane.x + x, pane.y + y, 400);
  await film.click({ page: app, x, y });
  await film.hold(900);
  await page.key('Escape');
  app.close();

  await film.caption('Put the same app in a note');
  const end = await page.waitFor('.mod-root .cm-content');
  await film.glide(end.x + 200, end.y + 150, 450);
  await film.click();
  await film.type(`\`\`\`helenite-app ${APP_ID}\n\`\`\`\n`, 1);
  await film.hold(1500);

  await film.caption('Drag it back to a tab: the table again');
  const bar = await page.box('.mod-root .workspace-tab-header');
  await drag(film, middle(await page.box(`.mod-right-split ${TAB}`, TAB_NAME)), [bar.x + bar.width + 60, bar.y + bar.height / 2], 1000);
  await film.hold(900);

  await film.caption('Build it once, it fits where you put it');
  await film.glide(640, 560, 500);
  await film.hold(1500);
  return film;
}
