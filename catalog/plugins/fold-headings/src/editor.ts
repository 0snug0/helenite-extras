// The editor's side: the arrows, and the rule for what a heading holds.
import { codeFolding, foldedRanges, foldService } from '@codemirror/language';
import { Prec, type EditorState, type Extension, type Range } from '@codemirror/state';
import { Decoration, EditorView, keymap, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import { editorEditorField, editorInfoField, MarkdownView } from 'obsidian';
import { addArrow, turnArrow } from './arrow';
import { Kept, NoteFolds } from './note';
import { canFold, foldedSections, keepFolds, pastSpec, sections, stayInHeading } from './state';

class ArrowWidget extends WidgetType {
  constructor(private folded: boolean) {
    super();
  }
  eq(other: ArrowWidget): boolean {
    return other.folded === this.folded;
  }
  toDOM(cm: EditorView): HTMLElement {
    const el = cm.dom.ownerDocument.createElement('span');
    el.className = 'fold-headings-place';
    addArrow(el, this.folded, () => {
      const at = cm.posAtDOM(el);
      const section = sections(cm.state.doc).find((s) => s.from === at);
      if (section) cm.plugin(folding)?.note?.toggle(section);
    });
    return el;
  }
  updateDOM(el: HTMLElement): boolean {
    turnArrow(el.firstElementChild as HTMLElement, this.folded);
    return true;
  }
  ignoreEvent(): boolean {
    return true;
  }
}

const notes = new WeakMap<MarkdownView, NoteFolds>();
export const foldsOf = (view: MarkdownView): NoteFolds | undefined => notes.get(view);

/** The tab an editor is the note of. Null for a message box, a board's card and other small editors. */
function tabOf(state: EditorState, cm?: EditorView): MarkdownView | null {
  const view: unknown = state.field(editorInfoField, false);
  if (!(view instanceof MarkdownView)) return null;
  // A small editor can name the tab it is in as its owner. The tab has none of its own yet while it is being made.
  const own = (view.editor as unknown as { cm?: EditorView } | undefined)?.cm;
  const its = cm ?? state.field(editorEditorField, false);
  return !own || !its || own === its ? view : null;
}

class Folding {
  decorations: DecorationSet;
  note: NoteFolds | null = null;
  private view: MarkdownView | null;

  constructor(cm: EditorView) {
    this.view = tabOf(cm.state, cm);
    if (this.view) notes.set(this.view, (this.note = new NoteFolds(cm, this.view, kept)));
    this.decorations = this.draw(cm);
  }

  update(u: ViewUpdate): void {
    if (!this.note) return;
    if (u.docChanged || u.viewportChanged || foldedRanges(u.startState) !== foldedRanges(u.state)) this.decorations = this.draw(u.view);
  }

  private draw(cm: EditorView): DecorationSet {
    if (!this.note) return Decoration.none;
    const { from, to } = cm.viewport;
    const folded = new Set(foldedSections(cm.state));
    const marks: Range<Decoration>[] = [];
    for (const s of sections(cm.state.doc)) {
      if (s.from < from || s.from > to || !canFold(s)) continue;
      const is = folded.has(s);
      marks.push(Decoration.line({ class: `fold-headings-line${is ? ' fold-headings-folded' : ''}` }).range(s.from));
      marks.push(Decoration.widget({ widget: new ArrowWidget(is), side: -1 }).range(s.from));
    }
    return Decoration.set(marks, true);
  }

  destroy(): void {
    this.note?.drop();
    if (this.view && notes.get(this.view) === this.note) notes.delete(this.view);
  }
}

const kept = new Kept();
const folding: ViewPlugin<Folding> = ViewPlugin.fromClass(Folding, { decorations: (p) => p.decorations });

/** Stands for the hidden text at the end of a folded heading. A click unfolds it, as the arrow does. */
function dots(cm: EditorView, onclick: (e: Event) => void): HTMLElement {
  const el = cm.dom.ownerDocument.createElement('span');
  el.className = 'fold-headings-dots';
  el.textContent = '…';
  el.addEventListener('click', onclick);
  return el;
}

function past(cm: EditorView): boolean {
  const spec = pastSpec(cm.state);
  if (spec) cm.dispatch(spec);
  return !!spec;
}

export function foldHeadings(): Extension {
  const noteOf = (state: EditorState): NoteFolds | undefined => {
    const view = tabOf(state);
    return view ? notes.get(view) : undefined;
  };
  return [
    codeFolding({ placeholderDOM: dots }),
    foldService.of((state, from) => {
      if (!tabOf(state)) return null;
      const s = sections(state.doc).find((h) => h.from === from);
      return s && canFold(s) ? { from: s.head, to: s.to } : null;
    }),
    keepFolds((state) => noteOf(state)?.opened() ?? null),
    stayInHeading,
    Prec.high(keymap.of([{ key: 'ArrowRight', run: past }, { key: 'Alt-ArrowRight', run: past }])),
    folding,
    // Once the editor has drawn itself: reading view is drawn from its state.
    EditorView.updateListener.of((u) => u.view.plugin(folding)?.note?.updated(u)),
  ];
}
