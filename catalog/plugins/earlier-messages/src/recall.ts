// Ties the list to a message box: when it opens, what the keys do while it is open, and what a pick puts in the box.
import { Transaction, type Extension } from '@codemirror/state';
import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { BoxList } from '../../file-mentions/src/list';
import { hoverText, oneLine, when, type Sent } from './messages';

/** A session's message box. */
export interface Box {
  /** What was sent from it before, oldest first. */
  messages(): Promise<Sent[]>;
  /** It has just sent this. */
  sent(text: string): void;
}

export interface Source {
  /** False once the plugin is off: a box drawn before keeps the extension. */
  on(): boolean;
  /** The box this editor is, or null when it is no session's. */
  box(el: HTMLElement): Box | null;
  /** Shows more of a message when the pointer is on its row. */
  tooltip?(el: HTMLElement, text: string): void;
}

/** A row is one line: no need to draw more of a long message than fits. */
const DRAWN = 300;

class Recall {
  private list: BoxList<Sent> | null = null;
  /** The messages are being read: the keys pressed meanwhile count once the list is there. */
  private waiting: { moves: number; pick: boolean } | null = null;
  /** The text is the user's own, not put there by Helenite. */
  private typed = false;
  /** The box, found while its view was there: one that starts a session goes with its text still in it. */
  private box: Box | null = null;
  /** Enter picked a row and is still held down. */
  private held = false;
  private gone = false;

  constructor(private readonly cm: EditorView, private readonly source: Source) {
    // On the way down to the text: the box sends on Enter, and Esc stops the turn, from listeners on the text and above.
    cm.dom.addEventListener('keydown', this.key, true);
    cm.contentDOM.addEventListener('blur', this.close);
  }

  update(u: ViewUpdate): void {
    if (u.docChanged) this.changed(u);
    else if (u.geometryChanged && this.list?.open) queueMicrotask(() => !this.gone && this.list?.place());
  }

  destroy(): void {
    this.gone = true;
    // The New session box turns into the session while it is busy sending.
    if (this.typed && this.composer()?.classList.contains('is-busy')) this.box?.sent(this.cm.state.doc.toString());
    this.cm.dom.removeEventListener('keydown', this.key, true);
    this.cm.contentDOM.removeEventListener('blur', this.close);
    this.waiting = null;
    this.list?.destroy();
  }

  private composer(): HTMLElement | null {
    return this.source.on() ? this.cm.dom.closest<HTMLElement>('.hel-composer') : null;
  }

  private changed(u: ViewUpdate): void {
    this.close();
    const byUser = u.transactions.some((t) => t.docChanged && t.annotation(Transaction.userEvent) !== undefined);
    // The box empties itself once a message is sent; what the user deletes carries their event.
    const sent = this.typed && !byUser && !u.state.doc.length;
    const first = byUser && !this.typed;
    this.typed = byUser && u.state.doc.length > 0;
    if ((!sent && !first) || !this.composer()) return;
    this.box = this.source.box(this.cm.dom);
    if (sent) this.box?.sent(u.startState.doc.toString());
  }

  private readonly close = (): void => {
    this.waiting = null;
    this.list?.close();
  };

  /** Opens the list once the messages are read. False when `↑` is not for it. */
  private open(): boolean {
    const { state } = this.cm;
    if (state.doc.length || !state.facet(EditorView.editable)) return false;
    const composer = this.composer();
    const box = composer && this.source.box(this.cm.dom);
    if (!box) return false;
    const waiting = (this.waiting = { moves: 0, pick: false });
    void box.messages().catch(() => []).then((rows) => {
      // Typing, Esc or a click elsewhere called it off.
      if (this.gone || this.waiting !== waiting) return;
      this.waiting = null;
      if (!rows.length || !this.source.on()) return;
      this.list ??= new BoxList<Sent>(composer, this.cm.contentDOM, {
        cls: 'earlier-messages-list', label: 'Earlier messages', fromEnd: true, pick: (m) => this.pick(m), tooltip: this.source.tooltip,
        row: (m) => ({ name: oneLine(m.text.slice(0, DRAWN)), desc: when(m.at), title: hoverText(m.text) }),
      });
      this.list.show(rows);
      if (waiting.moves) this.list.move(waiting.moves);
      if (waiting.pick) this.pick(this.list.current!);
    });
    return true;
  }

  private move(by: number): void {
    if (this.waiting) this.waiting.moves = Math.min(0, this.waiting.moves + by);
    else this.list?.move(by);
  }

  /** Puts the message in the box. It is never sent from here. */
  private pick(m: Sent): void {
    this.close();
    const { state } = this.cm;
    const insert = state.toText(m.text);
    this.cm.dispatch({ changes: { from: 0, to: state.doc.length, insert }, selection: { anchor: insert.length }, scrollIntoView: true, userEvent: 'input.complete' });
  }

  private readonly key = (e: KeyboardEvent): void => {
    // An input method's own keys. 229 is what it reports where isComposing is late.
    if (e.isComposing || this.cm.composing || e.keyCode === 229) return;
    if (!e.repeat) this.held = false;
    if (this.waiting || this.list?.open) {
      if (e.key === 'ArrowUp') this.move(-1);
      else if (e.key === 'ArrowDown') this.move(1);
      else if (e.key === 'Escape') this.close();
      else if (e.key === 'Enter' || e.key === 'Tab') {
        // With any other key held too: some of those send.
        this.held = e.key === 'Enter';
        if (this.waiting) this.waiting.pick = true;
        else if (this.list?.current) this.pick(this.list.current);
      } else return;
    } else if (e.key === 'Enter' && this.held) {
      // Enter held a little long repeats, and would send what it has just picked.
    } else if (e.key !== 'ArrowUp' || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || !this.open()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
}

export const recall = (source: Source): Extension => ViewPlugin.define((cm) => new Recall(cm, source));
