// The file's text: CodeMirror, read only, with line numbers, wrapping, find and highlighting.
import { StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { highlightSelectionMatches, openSearchPanel, search, searchKeymap } from '@codemirror/search';
import { EditorState, RangeSet, StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, drawSelection, EditorView, gutterLineClass, GutterMarker, keymap, lineNumbers } from '@codemirror/view';
import { classHighlighter } from '@lezer/highlight';
import { changeBetween } from './files';
import { findPanel } from './find';
import { modeFor } from './language';

/** Where the reader is: the character at the top, so wrapped lines and a new width keep the place. */
export type Place = number;

const setMark = StateEffect.define<number>();

const gutterMark = new (class extends GutterMarker {
  elementClass = 'code-files-target';
})();
const lineMark = Decoration.line({ class: 'code-files-target' });

/** The line a link named, as the position it starts at. It moves with edits above it. */
const marked = StateField.define<number | null>({
  create: () => null,
  update(at, tr) {
    let next = at === null || !tr.docChanged ? at : tr.state.doc.lineAt(tr.changes.mapPos(at, 1)).from;
    for (const e of tr.effects) if (e.is(setMark)) next = e.value;
    return next;
  },
  provide: (field) => [
    EditorView.decorations.from(field, (at) => (at === null ? Decoration.none : Decoration.set([lineMark.range(at)]))),
    gutterLineClass.from(field, (at) => (at === null ? RangeSet.empty : RangeSet.of([gutterMark.range(at)]))),
  ],
});

export class Source {
  readonly view: EditorView;

  constructor(parent: HTMLElement, text: string, name: string, extension: string) {
    const mode = modeFor(name, extension);
    const extensions: Extension[] = [
      EditorState.readOnly.of(true),
      lineNumbers(), drawSelection(), highlightSelectionMatches(), search({ top: true, createPanel: findPanel }), marked,
      syntaxHighlighting(classHighlighter),
      mode ? StreamLanguage.define(mode) : [],
      keymap.of(searchKeymap),
      EditorView.lineWrapping,
      // Read only, but still focusable, so the keys for select, copy and find reach it.
      EditorView.contentAttributes.of({ 'aria-label': name, 'aria-readonly': 'true' }),
    ];
    this.view = new EditorView({ parent, state: EditorState.create({ doc: text, extensions }) });
  }

  /** The new text from disk, with the line that was at the top still there. */
  setText(next: string): void {
    const change = changeBetween(this.view.state.doc.toString(), next);
    if (!change) return;
    const changes = this.view.state.changes(change);
    const kept = this.view.scrollSnapshot().map(changes);
    this.view.dispatch({ changes, effects: kept ? [kept] : [] });
  }

  /** Marks a 1-based line and brings it to the middle. */
  goTo(line: number): void {
    const { from } = this.view.state.doc.line(line);
    this.view.dispatch({ selection: { anchor: from }, effects: [setMark.of(from), EditorView.scrollIntoView(from, { y: 'center' })] });
  }

  get place(): Place {
    return this.view.lineBlockAtHeight(this.view.scrollDOM.scrollTop).from;
  }

  set place(at: Place) {
    this.view.dispatch({ effects: EditorView.scrollIntoView(Math.min(at, this.view.state.doc.length), { y: 'start' }) });
  }

  get markedLine(): number | null {
    const at = this.view.state.field(marked);
    return at === null ? null : this.view.state.doc.lineAt(at).number;
  }

  find(): void {
    openSearchPanel(this.view);
  }

  focus(): void {
    this.view.focus();
  }

  destroy(): void {
    this.view.destroy();
  }
}
