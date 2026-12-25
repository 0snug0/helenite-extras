// The list in a real message box: the design system's composer around an editor, as the app builds it.
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { composer, type ComposerField } from '../../../../packages/ui/src/composer';
import { fileMentions } from '../src/mentions';
import { entries } from '../src/rank';

const FILES = ['src/lake-map.ts', 'Trips/Lake house.md', 'other.md'];
let on = true;
// jsdom lays out no text, which the editor measures.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;

function box(inComposer = true) {
  const sent = vi.fn();
  let cm!: EditorView;
  const input = (parent: HTMLElement): ComposerField => {
    cm = new EditorView({
      parent: parent.appendChild(document.createElement('div')),
      state: EditorState.create({
        extensions: [
          fileMentions({ on: () => on, entries: () => entries(FILES, ['Pictures/lake'], ['other.md']), path: (e) => e.path }),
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
  if (inComposer) composer(host, { onSubmit: sent, createInput: input, slashCommands: () => [{ name: 'review' }] });
  else input(host);
  const list = () => host.querySelector<HTMLElement>('.file-mentions-list');
  return {
    cm, sent, list,
    text: () => cm.state.doc.toString(),
    open: () => !!list() && !list()!.hidden,
    slash: () => !host.querySelector<HTMLElement>('.hel-composer-menu:not(.file-mentions-list)')!.hidden,
    rows: () => [...(list()?.children ?? [])].map((r) => (r as HTMLElement).title),
    async type(s: string, userEvent = 'input.type') {
      for (const c of s) cm.dispatch({ ...cm.state.replaceSelection(c), userEvent });
      await new Promise((r) => setTimeout(r, 0));
    },
    async key(key: string, more: KeyboardEventInit = {}) {
      const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more });
      cm.contentDOM.dispatchEvent(e);
      await new Promise((r) => setTimeout(r, 0));
      return e;
    },
  };
}

afterEach(() => {
  on = true;
  document.body.innerHTML = '';
});

describe('the list in a message box', () => {
  it('opens on @ with the files opened last, and narrows', async () => {
    const b = box();
    await b.type('see @');
    expect(b.rows()).toEqual(['other.md']);
    await b.type('lake');
    expect(b.rows()).toEqual(['Pictures/lake/', 'src/lake-map.ts', 'Trips/Lake house.md']);
  });
  it('Enter on a row writes the path and sends nothing; the next Enter sends once', async () => {
    const b = box();
    await b.type('see @lake-');
    expect((await b.key('Enter')).defaultPrevented).toBe(true);
    expect(b.text()).toBe('see @src/lake-map.ts ');
    expect(b.sent).not.toHaveBeenCalled();
    expect(b.open()).toBe(false);
    await b.key('Enter');
    expect(b.sent).toHaveBeenCalledTimes(1);
  });
  it('Tab picks, arrows move and go round, and a name with a space is quoted', async () => {
    const b = box();
    await b.type('@lake');
    await b.key('ArrowUp');
    await b.key('Tab');
    expect(b.text()).toBe('@"Trips/Lake house.md" ');
  });
  it('a click picks', async () => {
    const b = box();
    await b.type('@other');
    b.list()!.firstElementChild!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    expect(b.text()).toBe('@other.md ');
  });
  it('with no match it closes and Enter sends once', async () => {
    const b = box();
    await b.type('@lake');
    await b.type('zzz');
    expect(b.open()).toBe(false);
    await b.key('Enter');
    expect(b.sent).toHaveBeenCalledTimes(1);
    expect(b.sent).toHaveBeenCalledWith('@lakezzz');
  });
  it('Esc closes it for that word only, and goes no further', async () => {
    const b = box();
    const above = vi.fn();
    document.body.addEventListener('keydown', above, { once: true });
    await b.type('@la');
    await b.key('Escape');
    expect(above).not.toHaveBeenCalled();
    await b.type('ke');
    expect(b.open()).toBe(false);
    await b.type(' @la');
    expect(b.open()).toBe(true);
    await b.key('Escape');
    await b.key('Enter');
    expect(b.sent).toHaveBeenCalledTimes(1);
  });
  it("leaves an input method's keys alone", async () => {
    const b = box();
    await b.type('@lake', 'input.type.compose');
    expect(b.open()).toBe(true);
    for (const more of [{ isComposing: true }, { keyCode: 229 }]) await b.key('Enter', { ...more, isComposing: true });
    expect(b.text()).toBe('@lake');
    expect(b.open()).toBe(true);
    expect(b.sent).not.toHaveBeenCalled();
    await b.key('Enter');
    expect(b.text()).toBe('@Pictures/lake/ ');
  });
  it('keys work as before while it is closed, and Cmd+Enter always does', async () => {
    const b = box();
    await b.type('hello');
    for (const k of ['ArrowDown', 'Tab', 'Escape']) expect((await b.key(k)).defaultPrevented).toBe(false);
    await b.type(' @lake');
    await b.key('Enter', { metaKey: true });
    expect(b.sent).toHaveBeenCalledWith('hello @lake');
  });
  it('is never open with the "/" list', async () => {
    const b = box();
    b.cm.focus();
    // The commands are asked for on the first key.
    await b.type('/r');
    await b.type('e');
    expect([b.slash(), b.open()]).toEqual([true, false]);
    await b.type('view @lake');
    expect([b.slash(), b.open()]).toEqual([false, true]);
  });
  it('tells a screen reader what is open and marked, and puts the "/" list back', async () => {
    const b = box();
    const input = b.cm.contentDOM;
    const slash = input.getAttribute('aria-controls');
    await b.type('@lake');
    await b.key('ArrowDown');
    expect(input.getAttribute('aria-controls')).toBe(b.list()!.id);
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(input.getAttribute('aria-activedescendant')!)?.title).toBe('src/lake-map.ts');
    await b.key('Escape');
    expect(input.getAttribute('aria-controls')).toBe(slash);
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(input.hasAttribute('aria-activedescendant')).toBe(false);
  });
  it('does not open for a paste or a restored draft, outside a message box, or once the plugin is off', async () => {
    const b = box();
    await b.type('@lake', 'input.paste');
    expect(b.open()).toBe(false);
    b.cm.dispatch({ changes: { from: 0, to: 5, insert: '@lake' } });
    await b.type('');
    expect(b.open()).toBe(false);
    const note = box(false);
    await note.type('@lake');
    expect(note.list()).toBeNull();
    on = false;
    const off = box();
    await off.type('@lake');
    expect(off.list()).toBeNull();
  });
  it('writes over the whole word, with one space after it', async () => {
    const b = box();
    b.cm.dispatch({ changes: { from: 0, insert: 'see @lk-map now' }, selection: { anchor: 6 } });
    await b.type('a');
    expect(b.open()).toBe(false);
    await b.type('ke');
    b.cm.dispatch({ changes: { from: 9, to: 10 }, userEvent: 'delete.forward' });
    await b.type('');
    expect(b.rows()).toEqual(['src/lake-map.ts']);
    await b.key('Enter');
    expect(b.text()).toBe('see @src/lake-map.ts now');
    expect(b.cm.state.selection.main.head).toBe('see @src/lake-map.ts '.length);
  });
  it('opens under the box, or over it where there is more room, and stays by the box when the text is taller', async () => {
    const at = async (text: [number, number], host: [number, number]) => {
      const b = box();
      const rect = ([top, bottom]: [number, number]) => () => ({ top, bottom, left: 10, width: 300 }) as DOMRect;
      b.cm.contentDOM.getBoundingClientRect = rect(text);
      b.cm.contentDOM.closest('.hel-composer-host')!.getBoundingClientRect = rect(host);
      await b.type('@lake');
      const { top, bottom, left, width, maxHeight } = b.list()!.style;
      return { top, bottom, left, width, maxHeight };
    };
    const height = window.innerHeight; // 768
    expect(await at([100, 160], [100, 160])).toEqual({ top: '164px', bottom: '', left: '10px', width: '300px', maxHeight: '240px' });
    expect(await at([600, 660], [600, 660])).toEqual({ top: '', bottom: `${height - 600 + 4}px`, left: '10px', width: '300px', maxHeight: '240px' });
    expect(await at([-400, 700], [400, 700])).toMatchObject({ bottom: `${height - 400 + 4}px` });
  });
});
