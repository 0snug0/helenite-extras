// The list in a real message box: the design system's composer around an editor, as the app builds it, with Point at a file on too.
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { composer, type ComposerField } from '../../../../packages/ui/src/composer';
import { fileMentions } from '../../file-mentions/src/mentions';
import { entries } from '../../file-mentions/src/rank';
import type { Sent } from '../src/messages';
import { recall } from '../src/recall';

// jsdom lays out no text, which the editor measures.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
const LONG = 'Compare the cabins:\n\n- price\n- distance';
const SENT: Sent[] = ['first', LONG, 'last'].map((text, i) => ({ at: `2026-12-01T10:0${i}:00Z`, text }));
const tick = () => new Promise((r) => setTimeout(r, 0));
let on = true;

function box(o: { rows?: Sent[] | Promise<Sent[]>; session?: boolean; inComposer?: boolean; onSubmit?: () => unknown } = {}) {
  const sent = vi.fn(o.onSubmit);
  const remembered: string[] = [];
  let cm!: EditorView;
  const input = (parent: HTMLElement): ComposerField => {
    cm = new EditorView({
      parent: parent.appendChild(document.createElement('div')),
      state: EditorState.create({
        extensions: [
          recall({ on: () => on, box: () => (o.session === false ? null : { messages: async () => o.rows ?? SENT, sent: (t) => void remembered.push(t) }) }),
          fileMentions({ on: () => true, entries: () => entries(['lake.md'], [], ['lake.md']), path: (e) => e.path }),
          EditorView.updateListener.of((u) => void (u.docChanged && u.view.contentDOM.dispatchEvent(new Event('input', { bubbles: true })))),
        ],
      }),
    });
    const el = cm.contentDOM as unknown as ComposerField;
    Object.defineProperties(el, {
      value: { get: () => cm.state.doc.toString(), set: (v: string) => cm.dispatch({ changes: { from: 0, to: cm.state.doc.length, insert: v }, selection: { anchor: v.length } }) },
      selectionStart: { get: () => cm.state.selection.main.from },
      readOnly: { value: false, writable: true },
    });
    el.setSelectionRange = (anchor, head) => cm.dispatch({ selection: { anchor, head } });
    return el;
  };
  const host = document.body.appendChild(document.createElement('div'));
  // An empty box can send too, as the New session box does.
  if (o.inComposer !== false) composer(host, { onSubmit: sent, allowEmpty: true, layout: 'card', createInput: input, slashCommands: () => [{ name: 'review' }] });
  else input(host);
  const list = () => host.querySelector<HTMLElement>('.earlier-messages-list');
  const shows = (selector: string) => host.querySelector<HTMLElement>(selector)?.hidden === false;
  return {
    cm, sent, list, remembered, host,
    text: () => cm.state.doc.toString(),
    open: () => shows('.earlier-messages-list'),
    files: () => shows('.file-mentions-list'),
    slash: () => shows('.hel-composer-menu:not(.file-mentions-list):not(.earlier-messages-list)'),
    marked: () => list()?.querySelector<HTMLElement>('.is-selected')?.title,
    async type(s: string) {
      for (const c of s) cm.dispatch({ ...cm.state.replaceSelection(c), userEvent: 'input.type' });
      await tick();
    },
    /** Without waiting for what it starts. */
    press(key: string, more: KeyboardEventInit = {}) {
      const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more });
      cm.contentDOM.dispatchEvent(e);
      return e;
    },
    async key(key: string, more: KeyboardEventInit = {}) {
      const e = this.press(key, more);
      await tick();
      return e;
    },
  };
}

afterEach(() => {
  on = true;
  document.body.innerHTML = '';
});

describe('the list in a message box', () => {
  it('opens on ↑ in an empty box, newest at the bottom and marked', async () => {
    const b = box();
    expect((await b.key('ArrowUp')).defaultPrevented).toBe(true);
    expect([...b.list()!.children].map((r) => (r as HTMLElement).title)).toEqual(['first', LONG.replace('\n\n', '\n'), 'last']);
    expect(b.list()!.children[1]!.firstElementChild!.textContent).toBe('Compare the cabins: - price - distance');
    expect(b.marked()).toBe('last');
  });
  it('Enter on a row fills the box and sends nothing; the next Enter sends once', async () => {
    const b = box();
    await b.key('ArrowUp');
    await b.key('ArrowUp');
    expect((await b.key('Enter')).defaultPrevented).toBe(true);
    expect(b.text()).toBe(LONG);
    expect(b.cm.state.selection.main.head).toBe(LONG.length);
    expect([b.open(), b.slash(), b.files()]).toEqual([false, false, false]);
    expect(b.sent).not.toHaveBeenCalled();
    await b.key('Enter');
    expect(b.sent).toHaveBeenCalledTimes(1);
    expect(b.sent).toHaveBeenCalledWith(LONG);
  });
  it('Enter held down, or with another key, does not send what it picked', async () => {
    for (const more of [{}, { metaKey: true }, { ctrlKey: true, shiftKey: true }]) {
      const b = box();
      await b.key('ArrowUp');
      await b.key('Enter', more);
      await b.key('Enter', { ...more, repeat: true });
      expect(b.text()).toBe('last');
      expect(b.sent).not.toHaveBeenCalled();
      await b.key('Enter');
      expect(b.sent).toHaveBeenCalledTimes(1);
    }
  });
  it('keys pressed while the messages are read count, and Enter sends no empty message', async () => {
    let give!: (m: Sent[]) => void;
    const b = box({ rows: new Promise((r) => (give = r)) });
    for (const k of ['ArrowUp', 'ArrowUp', 'Enter']) b.press(k);
    give(SENT);
    await tick();
    expect(b.text()).toBe(LONG);
    expect(b.sent).not.toHaveBeenCalled();
  });
  it('typing or Esc while they are read calls it off', async () => {
    for (const stop of ['x', 'Escape']) {
      let give!: (m: Sent[]) => void;
      const b = box({ rows: new Promise((r) => (give = r)) });
      b.press('ArrowUp');
      if (stop === 'x') await b.type('x');
      else b.press(stop);
      give(SENT);
      await tick();
      expect(b.open()).toBe(false);
    }
  });
  it('the arrows stop at both ends', async () => {
    const b = box();
    await b.key('ArrowUp');
    await b.key('ArrowDown');
    expect(b.marked()).toBe('last');
    for (let i = 0; i < 5; i++) await b.key('ArrowUp');
    expect(b.marked()).toBe('first');
    await b.key('ArrowDown');
    await b.key('Tab');
    expect(b.text()).toBe(LONG);
  });
  it('a click picks', async () => {
    const b = box();
    await b.key('ArrowUp');
    b.list()!.firstElementChild!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    expect(b.text()).toBe('first');
    expect(b.sent).not.toHaveBeenCalled();
  });
  it('Esc closes it and goes no further; the next one does', async () => {
    const b = box();
    const above = vi.fn();
    b.host.addEventListener('keydown', above);
    await b.key('ArrowUp');
    await b.key('Escape');
    expect(b.open()).toBe(false);
    expect(above).not.toHaveBeenCalled();
    await b.key('Escape');
    expect(above).toHaveBeenCalledTimes(1);
  });
  it('typing closes it, and the text stays', async () => {
    const b = box();
    await b.key('ArrowUp');
    await b.type('h');
    expect([b.open(), b.text()]).toEqual([false, 'h']);
  });
  it('with text in the box, ↑ is the cursor\'s', async () => {
    const b = box();
    const cursor = vi.fn((e: Event) => e.defaultPrevented);
    b.cm.contentDOM.addEventListener('keydown', cursor);
    await b.type(' ');
    await b.key('ArrowUp');
    expect(cursor).toHaveReturnedWith(false);
    expect(b.list()).toBeNull();
  });
  it('does not open with nothing sent, with a key held, outside a session\'s box, or once the plugin is off', async () => {
    const empty = box({ rows: [] });
    await empty.key('ArrowUp');
    expect(empty.list()).toBeNull();
    const b = box();
    expect((await b.key('ArrowUp', { shiftKey: true })).defaultPrevented).toBe(false);
    expect((await b.key('ArrowUp', { isComposing: true })).defaultPrevented).toBe(false);
    for (const other of [box({ session: false }), box({ inComposer: false })]) {
      expect((await other.key('ArrowUp')).defaultPrevented).toBe(false);
      expect(other.list()).toBeNull();
    }
    on = false;
    expect((await b.key('ArrowUp')).defaultPrevented).toBe(false);
  });
  it('opens over the whole box where it fits, else on the side with more room', async () => {
    const at = async (top: number, bottom: number) => {
      const b = box();
      b.host.querySelector('.hel-composer')!.getBoundingClientRect = () => ({ top, bottom, left: 10, width: 300 }) as DOMRect;
      await b.key('ArrowUp');
      Object.defineProperty(b.list()!, 'scrollHeight', { value: 240 });
      await b.key('Escape');
      await b.key('ArrowUp');
      const style = b.list()!.style;
      return [style.top, style.bottom, style.left, style.width];
    };
    const height = window.innerHeight; // 768
    expect(await at(300, 340)).toEqual(['', `${height - 300 + 4}px`, '10px', '300px']);
    expect(await at(100, 140)).toEqual(['144px', '', '10px', '300px']);
  });
  it('leaves the "@" and "/" lists as they were', async () => {
    const b = box();
    b.cm.focus();
    await b.key('ArrowUp');
    await b.key('Escape');
    await b.type('/r');
    await b.type('e');
    expect([b.slash(), b.files(), b.open()]).toEqual([true, false, false]);
    await b.key('ArrowUp');
    await b.key('Enter');
    expect(b.text()).toBe('/review ');
    await b.type('@la');
    expect(b.files()).toBe(true);
    await b.key('ArrowUp');
    await b.key('Enter');
    expect(b.text()).toBe('/review @lake.md ');
    expect(b.sent).not.toHaveBeenCalled();
  });
});

describe('what the box sent', () => {
  it('is remembered, also when it was picked', async () => {
    const b = box();
    await b.type('hello');
    await b.key('Enter');
    await b.key('ArrowUp');
    await b.key('Enter');
    await b.key('Enter');
    expect(b.remembered).toEqual(['hello', 'last']);
  });
  it('is not what you deleted, undid, or what was not taken', async () => {
    const b = box({ onSubmit: () => false });
    await b.type('hello');
    await b.key('Enter');
    b.cm.dispatch({ changes: { from: 0, to: 5 }, userEvent: 'delete.selection' });
    await b.type('x');
    b.cm.dispatch({ changes: { from: 0, to: 1 }, userEvent: 'undo' });
    expect(b.remembered).toEqual([]);
  });
  it('is not what Helenite puts in the box and sends', () => {
    const b = box();
    const input = b.cm.contentDOM as unknown as ComposerField;
    input.value = 'You are working on queue ticket';
    input.value = '';
    expect(b.remembered).toEqual([]);
  });
  it('is remembered from a box that turns into the session, but not from one that is closed', async () => {
    const starts = box({ onSubmit: () => new Promise(() => {}) });
    await starts.type('start');
    await starts.key('Enter');
    starts.cm.destroy();
    expect(starts.remembered).toEqual(['start']);
    const closed = box();
    await closed.type('draft');
    closed.cm.destroy();
    expect(closed.remembered).toEqual([]);
  });
});
