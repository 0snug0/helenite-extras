// The list in a real message box: the design system's composer around an editor, as the app builds it, with Point at a file and Earlier messages on.
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { composer, type ComposerField } from '../../../../packages/ui/src/composer';
import { fileMentions } from '../../file-mentions/src/mentions';
import { entries } from '../../file-mentions/src/rank';
import type { Sent } from '../../earlier-messages/src/messages';
import { recall } from '../../earlier-messages/src/recall';
import { NEW_ROW, savedBox, type MessageBox } from '../src/box';
import type { Message } from '../src/messages';

// jsdom lays out no text, which the editor measures.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
const SENT: Sent[] = ['first', 'last'].map((text, i) => ({ at: `2026-12-01T10:0${i}:00Z`, text }));
const tick = () => new Promise((r) => setTimeout(r, 0));
let on = true;
const SAVED: Message[] = [
  { id: 'm', name: 'Merge', text: 'Merge the pull request once its checks pass.\nThen ask @lake.md.' },
  { id: 'c', name: 'Commit and open a PR', text: '/review it, then commit.' },
  { id: 's', name: 'Summary', text: 'Say what changed.' },
];

function box(o: { saved?: Message[]; create?: () => Promise<boolean>; inComposer?: boolean } = {}) {
  const sent = vi.fn();
  const create = vi.fn(o.create ?? (async () => false));
  const focused: MessageBox[] = [];
  let cm!: EditorView;
  const input = (parent: HTMLElement): ComposerField => {
    cm = new EditorView({
      parent: parent.appendChild(document.createElement('div')),
      state: EditorState.create({
        extensions: [
          savedBox({ on: () => on, messages: () => o.saved ?? SAVED, reload: async () => {}, create, focused: (b) => void focused.push(b) }),
          recall({ on: () => true, box: () => ({ messages: async () => SENT, sent: () => {} }) }),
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
  const list = () => host.querySelector<HTMLElement>('.saved-messages-list');
  const shows = (selector: string) => host.querySelector<HTMLElement>(selector)?.hidden === false;
  return {
    cm, sent, create, focused, host, list,
    text: () => cm.state.doc.toString(),
    open: () => shows('.saved-messages-list'),
    files: () => shows('.file-mentions-list'),
    earlier: () => shows('.earlier-messages-list'),
    slash: () => shows('.hel-composer-menu:not(.file-mentions-list):not(.earlier-messages-list):not(.saved-messages-list)'),
    names: () => [...(list()?.children ?? [])].map((r) => r.firstElementChild!.textContent),
    marked: () => list()?.querySelector('.is-selected')?.firstElementChild?.textContent,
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
  it('opens on ; typed into an empty box, with the new row last', async () => {
    const b = box();
    await b.type(';');
    expect(b.names()).toEqual(['Merge', 'Commit and open a PR', 'Summary', NEW_ROW]);
    expect(b.marked()).toBe('Merge');
    expect(b.list()!.firstElementChild!.lastElementChild!.textContent).toBe('Merge the pull request once its checks pass. Then ask @lake.md.');
  });
  it('narrows by name, and closes with no match, leaving Enter to the box', async () => {
    const b = box();
    await b.type(';m');
    expect(b.names()).toEqual(['Merge', 'Commit and open a PR', 'Summary']);
    await b.type('e');
    expect(b.names()).toEqual(['Merge']);
    await b.type('zz');
    expect(b.open()).toBe(false);
    await b.key('Enter');
    expect(b.sent).toHaveBeenCalledWith(';mezz');
  });
  it('comes back when the no match is deleted', async () => {
    const b = box();
    await b.type(';mz');
    b.cm.dispatch({ changes: { from: 2, to: 3 }, userEvent: 'delete.backward' });
    await tick();
    expect(b.names()).toEqual(['Merge', 'Commit and open a PR', 'Summary']);
  });
  it('does not open for a later ;, a paste, several lines, text already there, or outside a composer', async () => {
    const later = box();
    await later.type('a;');
    const paste = box();
    paste.cm.dispatch({ changes: { from: 0, insert: ';me' }, selection: { anchor: 3 }, userEvent: 'input.paste' });
    const front = box();
    await front.type('text');
    front.cm.dispatch({ selection: { anchor: 0 } });
    await front.type(';');
    const lines = box();
    await lines.type(';');
    await lines.type('\nx');
    const outside = box({ inComposer: false });
    await outside.type(';');
    await tick();
    for (const b of [later, paste, front, lines, outside]) expect(b.open()).toBe(false);
  });
  it('Enter fills the whole box, sends nothing held down or with another key; the next Enter sends once', async () => {
    for (const more of [{}, { metaKey: true }, { ctrlKey: true, shiftKey: true }]) {
      const b = box();
      await b.type(';');
      expect((await b.key('Enter', more)).defaultPrevented).toBe(true);
      await b.key('Enter', { ...more, repeat: true });
      expect(b.text()).toBe(SAVED[0]!.text);
      expect(b.cm.state.selection.main.head).toBe(SAVED[0]!.text.length);
      expect([b.open(), b.files(), b.earlier(), b.slash()]).toEqual([false, false, false, false]);
      expect(b.sent).not.toHaveBeenCalled();
      await b.key('Enter');
      expect(b.sent).toHaveBeenCalledTimes(1);
      expect(b.sent).toHaveBeenCalledWith(SAVED[0]!.text);
    }
  });
  it('Tab and a click fill the box and send nothing', async () => {
    const tab = box();
    await tab.type(';');
    await tab.key('ArrowDown');
    await tab.key('ArrowDown');
    await tab.key('Tab');
    expect(tab.text()).toBe('Say what changed.');
    const click = box();
    await click.type(';');
    click.list()!.children[2]!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    expect(click.text()).toBe('Say what changed.');
    for (const b of [tab, click]) expect(b.sent).not.toHaveBeenCalled();
  });
  it('Esc closes it and goes no further, and it stays closed while the ; is there', async () => {
    const b = box();
    const above = vi.fn();
    b.host.addEventListener('keydown', above);
    await b.type(';');
    await b.key('Escape');
    expect([b.open(), above.mock.calls.length]).toEqual([false, 0]);
    await b.type('me');
    expect(b.open()).toBe(false);
  });
  it('the new row asks; cancel leaves the box, save takes the ; back', async () => {
    const cancel = box({ saved: [] });
    await cancel.type(';');
    expect(cancel.names()).toEqual([NEW_ROW]);
    await cancel.key('Enter');
    expect([cancel.create.mock.calls.length, cancel.text(), cancel.sent.mock.calls.length]).toEqual([1, ';', 0]);
    const save = box({ saved: [], create: async () => true });
    await save.type(';');
    await save.key('Enter');
    await save.key('Enter', { repeat: true });
    expect([save.text(), save.sent.mock.calls.length]).toEqual(['', 0]);
  });
  it('leaves the "@", "↑" and "/" lists as they were', async () => {
    const b = box();
    b.cm.focus();
    await b.key('ArrowUp');
    expect([b.earlier(), b.open()]).toEqual([true, false]);
    await b.key('Escape');
    await b.type('/re');
    expect([b.slash(), b.open()]).toEqual([true, false]);
    await b.key('Enter');
    await b.type('@la');
    expect([b.files(), b.open()]).toEqual([true, false]);
    await b.key('Enter');
    expect(b.text()).toBe('/review @lake.md ');
    expect(b.sent).not.toHaveBeenCalled();
    expect(b.focused.length).toBeGreaterThan(0);
  });
  it('does nothing once the plugin is off', async () => {
    const b = box();
    on = false;
    await b.type(';');
    expect(b.open()).toBe(false);
  });
});
