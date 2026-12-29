// Ties the list to a message box: when it opens, what the keys do while it is open, and what a pick writes.
import type { Extension } from '@codemirror/state';
import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { BoxList } from './list';
import { written } from './path';
import { rank, type Entry } from './rank';
import { mentionAt, type Mention } from './word';

export interface Source {
  /** False once the plugin is off: a box drawn before keeps the extension. */
  on(): boolean;
  /** The files and folders to pick from, read as the list opens. */
  entries(): Entry[];
  /** The path as the session behind this box finds it. */
  path(entry: Entry, box: HTMLElement): string;
}

class Mentions {
  private list: BoxList<Entry> | null = null;
  private all: Entry[] | null = null;
  /** Where the `@` is whose list was closed with Esc: it stays closed for that word. */
  private left: number | null = null;
  private queued = false;
  private typed = false;
  private gone = false;

  constructor(private readonly cm: EditorView, private readonly source: Source) {
    // On the way down to the text: the box sends on Enter, and Esc stops the turn, from listeners on the text and above.
    cm.dom.addEventListener('keydown', this.key, true);
    cm.contentDOM.addEventListener('blur', this.close);
  }

  update(u: ViewUpdate): void {
    if (u.docChanged && this.left !== null) this.left = u.changes.mapPos(this.left, 1);
    // Only typing opens it, never a paste, a restored draft or a click: Enter on a finished path sends.
    if (u.docChanged && u.transactions.some((t) => t.isUserEvent('input.type') || t.isUserEvent('delete'))) this.typed = true;
    if (!(this.typed || (this.list?.open && (u.docChanged || u.selectionSet || u.geometryChanged))) || this.queued) return;
    this.queued = true;
    // Once the box has seen the change too: its "/" list resets what the text says about an open list.
    queueMicrotask(() => {
      this.queued = false;
      const typed = this.typed;
      this.typed = false;
      if (!this.gone && (typed || this.list?.open)) this.refresh();
    });
  }

  destroy(): void {
    this.gone = true;
    this.cm.dom.removeEventListener('keydown', this.key, true);
    this.cm.contentDOM.removeEventListener('blur', this.close);
    this.list?.destroy();
  }

  private mention(): Mention | null {
    const { state } = this.cm;
    const { empty, head } = state.selection.main;
    if (!empty || state.selection.ranges.length > 1 || !state.facet(EditorView.editable)) return null;
    const line = state.doc.lineAt(head);
    const m = mentionAt(line.text, head - line.from);
    return m && { ...m, from: m.from + line.from, to: m.to + line.from };
  }

  private refresh(): void {
    const composer = this.source.on() ? this.cm.dom.closest<HTMLElement>('.hel-composer') : null;
    const m = composer && this.mention();
    if (!m || m.from !== this.left) this.left = null;
    if (!m || this.left !== null) return this.close();
    this.all ??= this.source.entries();
    const rows = rank(this.all, m.query);
    if (!rows.length) return this.list?.close();
    this.list ??= new BoxList<Entry>(composer, this.cm.contentDOM, {
      cls: 'file-mentions-list', label: 'Files', pick: (e) => this.pick(e),
      row: (e) => ({ name: e.name, desc: e.folder, title: e.path }),
    });
    this.list.show(rows);
  }

  private readonly close = (): void => {
    this.list?.close();
    this.all = null;
  };

  private pick(e: Entry): void {
    const m = this.mention();
    this.close();
    if (!m) return;
    const { state } = this.cm;
    const text = written(this.source.path(e, this.cm.dom));
    // One space after it, to go on typing: the one that is there already, if any.
    const next = state.sliceDoc(m.to, m.to + 1);
    const insert = next && next !== '\n' && /[\s\p{P}]/u.test(next) ? text : `${text} `;
    const caret = m.from + insert.length + (next === ' ' ? 1 : 0);
    this.cm.dispatch({ changes: { from: m.from, to: m.to, insert }, selection: { anchor: caret }, scrollIntoView: true, userEvent: 'input.complete' });
  }

  private readonly key = (e: KeyboardEvent): void => {
    // An input method's own keys: its Enter takes the word being typed. 229 is what it reports where isComposing is late.
    if (!this.list?.open || e.isComposing || this.cm.composing || e.keyCode === 229) return;
    const current = this.list.current;
    if (e.key === 'ArrowDown') this.list.move(1);
    else if (e.key === 'ArrowUp') this.list.move(-1);
    else if (current && (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey))) this.pick(current);
    else if (e.key === 'Escape') {
      this.left = this.mention()?.from ?? null;
      this.close();
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
}

export const fileMentions = (source: Source): Extension => ViewPlugin.define((cm) => new Mentions(cm, source));
