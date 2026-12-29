// Ties the list to a message box: when it opens, what the keys do while it is open, and what a pick puts in the box.
import type { Extension } from '@codemirror/state';
import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { hoverText, oneLine } from '../../earlier-messages/src/messages';
import { BoxList } from '../../file-mentions/src/list';
import { match, queryOf } from './match';
import type { Message } from './messages';

export const NEW_ROW = 'New saved message…';
/** A row is one line: no need to draw more of a long message than fits. */
const DRAWN = 300;

/** A row of the list: a saved message, or null for the row that makes one. */
type Row = Message | null;

/** A message box, as the command reaches it. */
export interface MessageBox {
  text(): string;
  /** Still drawn, and on screen. */
  shown(): boolean;
}

export interface Source {
  /** False once the plugin is off: a box drawn before keeps the extension. */
  on(): boolean;
  messages(): readonly Message[];
  /** Reads the messages again. */
  reload(): Promise<void>;
  /** Asks for a new message; resolves true once it is saved. */
  create(): Promise<boolean>;
  /** This box has the cursor now. */
  focused(box: MessageBox): void;
  /** Shows more of a message when the pointer is on its row. */
  tooltip?(el: HTMLElement, text: string): void;
}

class Saved implements MessageBox {
  private list: BoxList<Row> | null = null;
  /** `;` was typed into the empty box, and the text is still one typed line that starts with it. */
  private asked = false;
  /** The list was closed with Esc: it stays closed until the `;` is gone. */
  private left = false;
  private queued = false;
  /** Enter picked a row and is still held down. */
  private held = false;
  private gone = false;

  constructor(private readonly cm: EditorView, private readonly source: Source) {
    // On the way down to the text: the box sends on Enter, and Esc stops the turn, from listeners on the text and above.
    cm.dom.addEventListener('keydown', this.key, true);
    cm.contentDOM.addEventListener('blur', this.close);
    cm.contentDOM.addEventListener('focus', this.focus);
    if (cm.contentDOM.ownerDocument.activeElement === cm.contentDOM) this.focus();
  }

  text(): string {
    return this.cm.state.doc.toString();
  }

  shown(): boolean {
    return !this.gone && this.cm.dom.isConnected && this.cm.dom.getClientRects().length > 0;
  }

  update(u: ViewUpdate): void {
    if (u.docChanged) this.changed(u);
    if (!(u.docChanged ? this.asked || this.list?.open : this.list?.open && u.geometryChanged)) return;
    this.later();
  }

  destroy(): void {
    this.gone = true;
    this.cm.dom.removeEventListener('keydown', this.key, true);
    this.cm.contentDOM.removeEventListener('blur', this.close);
    this.cm.contentDOM.removeEventListener('focus', this.focus);
    this.list?.destroy();
  }

  private composer(): HTMLElement | null {
    return this.source.on() ? this.cm.dom.closest<HTMLElement>('.hel-composer') : null;
  }

  private changed(u: ViewUpdate): void {
    const typed = u.transactions.some((t) => t.isUserEvent('input.type'));
    const deleted = u.transactions.some((t) => t.isUserEvent('delete'));
    // Only typing asks: a paste, a restored draft or a pick does not.
    if (queryOf(u.state.doc.toString()) === null || !(typed || deleted)) this.asked = this.left = false;
    else if (!this.asked && typed && !u.startState.doc.length && this.composer()) {
      this.asked = true;
      void this.source.reload().then(() => this.asked && !this.gone && this.refresh(), () => {});
    }
  }

  private later(): void {
    if (this.queued) return;
    this.queued = true;
    // Once the box has seen the change too: its "/" list resets what the text says about an open list.
    queueMicrotask(() => {
      this.queued = false;
      if (!this.gone) this.refresh();
    });
  }

  private refresh(): void {
    const composer = this.composer();
    const query = this.asked && !this.left && this.cm.state.facet(EditorView.editable) ? queryOf(this.text()) : null;
    if (!composer || query === null) return this.close();
    const found = match(this.source.messages(), query);
    const rows: Row[] = query ? found : [...found, null];
    if (!rows.length) return this.close();
    this.list ??= new BoxList<Row>(composer, this.cm.contentDOM, {
      cls: 'saved-messages-list', label: 'Saved messages', pick: (m) => this.pick(m), tooltip: this.source.tooltip,
      row: (m) => (m ? { name: m.name, desc: oneLine(m.text.slice(0, DRAWN)), title: hoverText(m.text) } : { name: NEW_ROW, desc: '', title: 'Save a new message' }),
    });
    // A redraw with the same rows keeps the marked one.
    const marked = this.list.open ? this.list.current : undefined;
    this.list.show(rows);
    const at = marked === undefined ? 0 : rows.findIndex((r) => r?.id === marked?.id);
    if (at > 0) this.list.move(at);
  }

  private readonly focus = (): void => this.source.focused(this);

  private readonly close = (): void => this.list?.close();

  /** Puts the message in place of the whole box. It is never sent from here. */
  private pick(m: Row): void {
    this.close();
    if (!m) return void this.create();
    const insert = this.cm.state.toText(m.text);
    this.cm.dispatch({ changes: { from: 0, to: this.cm.state.doc.length, insert }, selection: { anchor: insert.length }, scrollIntoView: true, userEvent: 'input.complete' });
  }

  /** Once it is saved, the `;` that only opened the list is taken back. Cancel leaves the box as it was. */
  private async create(): Promise<void> {
    const was = this.text();
    if (!(await this.source.create()) || this.gone || this.text() !== was) return;
    this.cm.dispatch({ changes: { from: 0, to: was.length }, userEvent: 'delete.selection' });
  }

  private readonly key = (e: KeyboardEvent): void => {
    // An input method's own keys. 229 is what it reports where isComposing is late.
    if (e.isComposing || this.cm.composing || e.keyCode === 229) return;
    if (!e.repeat) this.held = false;
    // Shift with Enter alone is a new line. With another key some of these send, so the list takes those.
    const enter = e.key === 'Enter' && !(e.shiftKey && !e.metaKey && !e.ctrlKey);
    if (this.list?.open) {
      const current = this.list.current;
      if (e.key === 'ArrowDown') this.list.move(1);
      else if (e.key === 'ArrowUp') this.list.move(-1);
      else if (current !== undefined && (enter || (e.key === 'Tab' && !e.shiftKey))) {
        this.held = enter;
        this.pick(current);
      } else if (e.key === 'Escape') {
        this.left = true;
        this.close();
      } else return;
    } else if (!(e.key === 'Enter' && this.held)) return;
    // Enter held a little long repeats, and would send what it has just picked.
    e.preventDefault();
    e.stopImmediatePropagation();
  };
}

export const savedBox = (source: Source): Extension => ViewPlugin.define((cm) => new Saved(cm, source));
