// Films a page of a running app frame by frame: each frame moves the pointer, then takes a picture. The video's time is
// counted in frames, so a slow capture never makes a move jump. A pointer and a caption line are drawn into the page,
// because pictures taken over DevTools have no cursor.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const FPS = 30;
export const SIZE = { width: 1280, height: 720 };
const FOOT = 40;

/** Drawn over everything and never hit by the mouse, so drags find what is under it. */
function drawStage(foot) {
  const style = document.createElement('style');
  style.textContent = `
    .app-container { height: calc(100% - ${foot}px) !important; }
    .film-foot { position: fixed; inset: auto 0 0 0; height: ${foot}px; box-sizing: border-box; display: flex; align-items: center; z-index: 20000; pointer-events: none;
      padding: 0 var(--size-4-4); border-top: 1px solid var(--background-modifier-border); background: var(--background-primary); color: var(--text-normal); font-size: var(--font-ui-medium); }
    .film-pointer { position: fixed; left: 0; top: 0; width: 26px; height: 26px; z-index: 20001; pointer-events: none; }
    .film-pointer svg { display: block; width: 100%; height: 100%; transform-origin: 3px 3px; filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.4)); }
    .film-pointer.is-down svg { transform: scale(0.82); }
    .notice-container, .hel-notice-stack, .tooltip, .hel-tooltip { visibility: hidden !important; }`;
  const pointer = document.createElement('div');
  pointer.className = 'film-pointer';
  pointer.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 3l6.5 17 2.6-7 7-2.6z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const line = document.createElement('div');
  line.className = 'film-foot';
  document.head.append(style);
  document.body.append(line, pointer);
  window.dispatchEvent(new Event('resize'));
}

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export class Film {
  frames = 0;
  /** Where each caption starts, in seconds: which frames to look at afterwards. */
  marks = [];
  #at = { x: SIZE.width / 2, y: SIZE.height / 2 };
  #down = false;

  constructor(page, dir) {
    this.page = page;
    this.dir = dir;
    mkdirSync(dir, { recursive: true });
  }

  async start(x, y) {
    await this.page.eval(drawStage, FOOT);
    await this.#move(x, y);
  }

  async #move(x, y) {
    this.#at = { x, y };
    // `buttons` says the button is held, as in a person's drag.
    await this.page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: this.#down ? 'left' : 'none', buttons: this.#down ? 1 : 0 });
    await this.page.eval((px, py) => { document.querySelector('.film-pointer').style.transform = `translate(${px - 3}px, ${py - 3}px)`; }, x, y);
  }

  async #frame() {
    const { data } = await this.page.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(this.dir, `${String(this.frames++).padStart(5, '0')}.png`), Buffer.from(data, 'base64'));
  }

  async caption(text) {
    this.marks.push({ text, at: this.frames / FPS });
    await this.page.eval((t) => { document.querySelector('.film-foot').textContent = t; }, text);
  }

  async hold(ms) {
    for (let i = Math.round((ms / 1000) * FPS); i > 0; i--) await this.#frame();
  }

  async glide(x, y, ms) {
    const from = this.#at;
    const n = Math.max(1, Math.round((ms / 1000) * FPS));
    for (let i = 1; i <= n; i++) {
      const t = ease(i / n);
      await this.#move(from.x + (x - from.x) * t, from.y + (y - from.y) * t);
      await this.#frame();
    }
  }

  /** `inside` is a point of an app's own frame, `{ page, x, y }`, for a click the window cannot pass on to it. */
  async #button(type, inside) {
    this.#down = type === 'mousePressed';
    await this.page.eval((down) => document.querySelector('.film-pointer').classList.toggle('is-down', down), this.#down);
    const { page, x, y } = inside ?? { page: this.page, ...this.#at };
    await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: this.#down ? 1 : 0, clickCount: 1 });
  }

  press(inside) { return this.#button('mousePressed', inside); }
  release(inside) { return this.#button('mouseReleased', inside); }

  async click(inside) {
    await this.press(inside);
    await this.hold(100);
    await this.release(inside);
  }

  /** Types `text`, `each` characters to a frame. */
  async type(text, each = 1) {
    for (let i = 0; i < text.length; i += each) {
      await this.page.send('Input.insertText', { text: text.slice(i, i + each) });
      await this.#frame();
    }
  }
}
