// A small Chrome DevTools Protocol client for one Helenite page (Node's built-in WebSocket, no dependencies).
import { setTimeout as sleep } from 'node:timers/promises';

export async function listTargets(port) {
  const res = await fetch(`http://127.0.0.1:${port}/json`);
  return res.json();
}

export class Page {
  #ws;
  #next = 1;
  #waiting = new Map();

  static async connect(target) {
    const page = new Page();
    page.target = target;
    await page.#open(target.webSocketDebuggerUrl);
    await page.send('Runtime.enable');
    await page.send('Page.enable');
    return page;
  }

  #open(url) {
    return new Promise((resolve, reject) => {
      this.#ws = new WebSocket(url);
      this.#ws.addEventListener('open', () => resolve());
      this.#ws.addEventListener('error', () => reject(new Error(`cannot open ${url}`)));
      this.#ws.addEventListener('message', (e) => {
        const msg = JSON.parse(e.data);
        const call = this.#waiting.get(msg.id);
        if (!call) return;
        this.#waiting.delete(msg.id);
        if (msg.error) call.reject(new Error(`${call.method}: ${msg.error.message}`));
        else call.resolve(msg.result);
      });
    });
  }

  send(method, params = {}) {
    const id = this.#next++;
    return new Promise((done, fail) => {
      // A window that stops painting never answers: fail that shot instead of hanging the run.
      const late = setTimeout(() => reject(new Error(`${method}: no answer`)), 30000);
      const resolve = (v) => { clearTimeout(late); done(v); };
      const reject = (e) => { clearTimeout(late); this.#waiting.delete(id); fail(e); };
      this.#waiting.set(id, { resolve, reject, method });
      this.#ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    this.#ws.close();
  }

  /** Runs an expression (or a function with JSON arguments) in the page and returns its value. */
  async eval(code, ...args) {
    const expression = typeof code === 'function' ? `(${code})(...${JSON.stringify(args)})` : code;
    const out = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (out.exceptionDetails) throw new Error(out.exceptionDetails.exception?.description ?? out.exceptionDetails.text);
    return out.result.value;
  }

  /** The box of the first element matching `selector`, optionally the one containing `text`. */
  box(selector, text) {
    return this.eval((sel, want) => {
      const el = [...document.querySelectorAll(sel)].find((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (!want || (e.textContent + ' ' + (e.getAttribute('aria-label') ?? '')).includes(want));
      });
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    }, selector, text ?? null);
  }

  async waitFor(selector, text, ms = 15000) {
    const end = Date.now() + ms;
    for (;;) {
      const box = await this.box(selector, text);
      if (box) return box;
      if (Date.now() > end) throw new Error(`not found: ${selector}${text ? ` "${text}"` : ''}`);
      await sleep(150);
    }
  }

  async mouse(type, x, y, button = 'left') {
    await this.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : button, clickCount: 1 });
  }

  /** A real click (so menus and popovers open as they do for a person). */
  async click(selector, text, button = 'left') {
    await this.waitFor(selector, text);
    // Below the fold (a long Settings list): bring it into view before asking where it is.
    await this.eval((sel, want) => {
      const el = [...document.querySelectorAll(sel)].find((e) => e.getBoundingClientRect().width && (!want || (e.textContent + ' ' + (e.getAttribute('aria-label') ?? '')).includes(want)));
      el?.scrollIntoView({ block: 'nearest' });
    }, selector, text ?? null);
    const b = await this.waitFor(selector, text);
    const x = b.x + b.width / 2;
    const y = b.y + b.height / 2;
    await this.mouse('mouseMoved', x, y);
    await this.mouse('mousePressed', x, y, button);
    await this.mouse('mouseReleased', x, y, button);
    await sleep(400);
  }

  async type(text) {
    await this.send('Input.insertText', { text });
    await sleep(300);
  }

  /** `key` is a DOM key name; `modifiers` is a list of "meta", "shift", "alt", "ctrl". */
  async key(key, modifiers = []) {
    const bits = { alt: 1, ctrl: 2, meta: 4, shift: 8 };
    const mask = modifiers.reduce((m, k) => m | bits[k], 0);
    const codes = { Enter: 13, Escape: 27, Tab: 9, Backspace: 8, ArrowDown: 40, ArrowUp: 38 };
    const upper = key.length === 1 ? key.toUpperCase() : key;
    const base = {
      key,
      code: key.length === 1 ? (/[a-z]/i.test(key) ? `Key${upper}` : key === ',' ? 'Comma' : key) : key,
      windowsVirtualKeyCode: codes[key] ?? (key === ',' ? 188 : upper.charCodeAt(0)),
      modifiers: mask,
    };
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(key === 'Enter' ? { text: '\r' } : {}) });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    await sleep(400);
  }
}
