// What a shot can do: drive the vault window and save one picture into docs/site/images.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { vaultPage } from './app.mjs';
import { listTargets, Page } from './cdp.mjs';

export const IMAGES = join(dirname(fileURLToPath(import.meta.url)), '../../docs/site/images');
export const LIMIT = 120 * 1024;
export const VAULT = 'Field Notes';

export class Studio {
  constructor(port, out = IMAGES) {
    this.port = port;
    this.out = out;
    this.saved = [];
  }

  /** `setup` leaves the home vault's first-run wizard up instead of going to the demo vault. */
  async open({ setup = false } = {}) {
    this.page = await vaultPage(this.port, 'Helenite');
    await this.wait(() => !!window.helenite?.vaults);
    if (setup) {
      await sleep(3000);
      await this.size();
      return this;
    }
    await this.page.eval(async (name) => {
      const v = (await window.helenite.vaults.list()).find((x) => x.name === name);
      await window.helenite.vaults.switchTo(v.id);
    }, VAULT);
    this.page.close();
    this.page = await vaultPage(this.port, VAULT);
    await this.wait(() => !!window.app?.workspace?.layoutReady);
    await sleep(2000);
    await this.size();
    return this;
  }

  /** Another page target (the Settings window, a popout), found by a test of its target record. */
  async target(test, ms = 15000) {
    const end = Date.now() + ms;
    for (;;) {
      const found = (await listTargets(this.port)).find(test);
      if (found) return Page.connect(found);
      if (Date.now() > end) throw new Error('no such window');
      await sleep(300);
    }
  }

  async size(width = 1200, height = 760, page = this.page) {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await sleep(700);
  }

  eval(...args) {
    return this.page.eval(...args);
  }

  async wait(fn, ms = 20000) {
    const end = Date.now() + ms;
    while (!(await this.page.eval(fn).catch(() => false))) {
      if (Date.now() > end) throw new Error(`timed out: ${fn}`);
      await sleep(200);
    }
  }

  async command(id) {
    await this.page.eval((c) => void window.app.commands.executeCommandById(c), id);
    await sleep(900);
  }

  click(selector, text, button) {
    return this.page.click(selector, text, button);
  }

  sleep(ms) {
    return sleep(ms);
  }

  /** Closes what the last shot left open and puts the workspace back to one empty tab. */
  async reset({ left = false, right = false, bottom = false } = {}) {
    for (let i = 0; i < 3; i++) await this.page.key('Escape');
    await this.page.eval(async (open) => {
      const ws = window.app.workspace;
      for (const b of document.querySelectorAll('.hel-modal [data-action="cancel"], .modal-close-button')) b.click();
      const leaves = [];
      ws.iterateRootLeaves((l) => leaves.push(l));
      for (const l of leaves.slice(1)) l.detach();
      await leaves[0]?.setViewState({ type: 'empty' });
      for (const side of ['left', 'right', 'bottom']) {
        const split = ws[`${side}Split`];
        if (split) open[side] ? split.expand() : split.collapse();
      }
    }, { left, right, bottom });
    await this.page.size?.();
    await sleep(600);
  }

  async note(path, mode = 'preview') {
    await this.page.eval(async (p, m) => {
      const state = m === 'live' ? { mode: 'source', source: false } : { mode: m };
      await window.app.workspace.getLeaf(false).setViewState({ type: 'markdown', state: { file: p, ...state }, active: true });
    }, path, mode);
    await sleep(1500);
  }

  /** The box around the elements matching the selectors, grown by `pad` and kept inside the window. */
  async around(selectors, pad = 0, page = this.page) {
    const box = await page.eval((list, by) => {
      const rects = list.flatMap((s) => [...document.querySelectorAll(s)]).map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height);
      if (!rects.length) return null;
      const x = Math.max(0, Math.min(...rects.map((r) => r.left)) - by);
      const y = Math.max(0, Math.min(...rects.map((r) => r.top)) - by);
      return { x, y, width: Math.min(innerWidth, Math.max(...rects.map((r) => r.right)) + by) - x, height: Math.min(innerHeight, Math.max(...rects.map((r) => r.bottom)) + by) - y };
    }, [selectors].flat(), pad);
    if (!box) throw new Error(`nothing to capture: ${selectors}`);
    return box;
  }

  /** Saves docs/site/images/<name>.png, scaled down until it is under the size limit. */
  async shot(name, { of, pad = 0, clip, page = this.page } = {}) {
    // The pointer stays where the last click left it: no hover text in the picture.
    await page.mouse('mouseMoved', 1, 1);
    // No passing notices, and the throwaway folder reads as a person's home.
    await page.eval(() => {
      document.querySelectorAll('.notice-container, .hel-notice-stack, .tooltip, .hel-tooltip').forEach((n) => (n.style.visibility = 'hidden'));
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let t = walk.nextNode(); t; t = walk.nextNode()) {
        if (t.data.includes('/hdocs-') || t.data.includes('/scratchpad/')) t.data = t.data.replace(/(\/private)?\/[^\s"']*?\/home(?=\/|$|[\s"'])/g, '/Users/demo');
      }
    });
    await sleep(300);
    // Sandboxed frames (concept blocks, apps) paint a frame late: one throwaway capture first.
    await page.send('Page.captureScreenshot', { format: 'png' });
    await sleep(1000);
    const area = clip ?? (of ? await this.around(of, pad, page) : await page.eval(() => ({ x: 0, y: 0, width: innerWidth, height: innerHeight })));
    let png;
    for (let scale = 1; scale > 0.5; scale -= 0.08) {
      const out = await page.send('Page.captureScreenshot', { format: 'png', clip: { ...area, scale } });
      png = Buffer.from(out.data, 'base64');
      if (png.length <= LIMIT) break;
    }
    if (png.length > LIMIT) throw new Error(`${name}: ${png.length} bytes`);
    const file = join(this.out, `${name}.png`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, png);
    this.saved.push({ name, bytes: png.length, width: Math.round(area.width), height: Math.round(area.height) });
    return file;
  }
}

export const SETTINGS_PANES = ['.modal.mod-settings .vertical-tabs-container'];

/** Opens Settings on a page of it. */
export async function openSettings(s, tab) {
  await s.command('app:open-settings');
  const page = await s.target((t) => t.type === 'page' && t.title === 'Settings');
  await s.size(1100, 720, page);
  await s.sleep(1000);
  // The demo project's own plugin waits on a card above every page: answered, so the page shows.
  await page.eval(() => [...document.querySelectorAll('.hel-approval-cards button')].find((b) => b.textContent.trim() === 'Keep off')?.click());
  await s.sleep(600);
  await page.click('.vertical-tab-nav-item', tab);
  await s.sleep(1000);
  const on = await page.eval(() => document.querySelector('.vertical-tab-nav-item.is-active')?.textContent.trim());
  if (on !== tab) await page.click('.vertical-tab-nav-item', tab);
  await s.sleep(600);
  return page;
}

/** The sandboxed frame of an app that is showing `text`: clicks inside an app have to be made there. */
export async function appFrame(s, text, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    for (const target of (await listTargets(s.port)).filter((t) => t.url.startsWith('helenite-app:'))) {
      const frame = await Page.connect(target);
      if (await frame.eval((want) => document.body?.innerText.includes(want), text).catch(() => false)) return frame;
      frame.close();
    }
    await sleep(500);
  }
  throw new Error(`no app frame shows "${text}"`);
}

/** Clicks the element of an app whose own text is exactly `text`. */
export async function appClick(frame, text) {
  await frame.eval((want) => {
    const el = [...document.querySelectorAll('button, [role=button], [role=tab], a, .hel-list-row, .hel-list-row-title, .hel-tab')].find((e) => e.textContent.trim() === want);
    if (!el) throw new Error(`no "${want}" in the app`);
    el.click();
  }, text);
  await sleep(2500);
}
