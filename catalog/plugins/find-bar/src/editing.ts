// Finding while editing: CodeMirror's search package marks the matches, and the match you are on is the selection.
import { closeSearchPanel, openSearchPanel, search, SearchQuery, searchPanelOpen, setSearchQuery } from '@codemirror/search';
import { Compartment, EditorSelection, type Extension } from '@codemirror/state';
import { EditorView, panels, type Panel, type ViewUpdate } from '@codemirror/view';
import { findAll, matchAt, matchFrom, patternOf, step, type Match } from './match';
import { EDGE, type Place, type Report } from './place';

/** Holds, per editor, the element its panels are drawn in: outside the editor, so the bar is above the note's title too. */
const panelsIn = new Compartment();

export function editorSearch(panelFor: (cm: EditorView) => Panel | null): Extension {
  const none = (cm: EditorView): Panel => ({ dom: cm.dom.ownerDocument.createElement('div'), top: true });
  return [search({ top: true, createPanel: (cm) => panelFor(cm) ?? none(cm) }), panelsIn.of([])];
}

export class EditingPlace implements Place {
  private bar: HTMLElement | null = null;
  private words = '';
  private from = 0;
  private matches: Match[] = [];

  constructor(private cm: EditorView, private report: Report) {}

  /** The bar as CodeMirror's panel, or null while it is not shown here. */
  panel(): Panel | null {
    return this.bar && { dom: this.bar, top: true, update: (u) => this.updated(u) };
  }

  mount(frame: HTMLElement, bar: HTMLElement): void {
    this.bar = bar;
    // An element of our own: CodeMirror puts its theme's classes on it, and those would keep a hidden editor on screen.
    this.cm.dom.parentElement!.prepend(frame);
    this.cm.dispatch({ effects: panelsIn.reconfigure(panels({ topContainer: frame })) });
    openSearchPanel(this.cm);
  }

  unmount(): void {
    this.bar = null;
    this.matches = [];
    this.words = '';
    if (searchPanelOpen(this.cm.state)) closeSearchPanel(this.cm);
    this.cm.dispatch({ effects: [setSearchQuery.of(new SearchQuery({ search: '' })), panelsIn.reconfigure([])] });
  }

  selected(): string {
    const { from, to } = this.cm.state.selection.main;
    return this.cm.state.sliceDoc(from, to);
  }

  start(): void {
    const { from } = this.cm.state.selection.main;
    this.from = this.onScreen(from, 0) ? from : this.topOfScreen();
  }

  find(words: string, still = false): void {
    this.words = words;
    this.cm.dispatch({ effects: setSearchQuery.of(new SearchQuery({ search: patternOf(words), regexp: true })) });
    this.refresh();
    const i = matchFrom(this.matches, this.from);
    if (i >= 0) this.go(i, still);
    else this.tell();
  }

  step(dir: 1 | -1): void {
    const { from, to } = this.cm.state.selection.main;
    const i = step(this.matches, { from, to }, dir);
    if (i < 0) return;
    this.go(i);
    this.from = this.matches[i]!.from;
  }

  focus(): void {
    this.cm.focus();
  }

  private go(i: number, still = false): void {
    const { from, to } = this.matches[i]!;
    const see = still || this.onScreen(from, EDGE) ? [] : [EditorView.scrollIntoView(EditorSelection.range(from, to), { y: 'center' })];
    this.cm.dispatch({ selection: { anchor: from, head: to }, effects: see, userEvent: 'select.search' });
    this.tell();
  }

  /** The note was written in, or the cursor moved. */
  private updated(u: ViewUpdate): void {
    if (u.docChanged) {
      this.from = Math.min(u.changes.mapPos(this.from), u.state.doc.length);
      this.refresh();
    }
    if (u.docChanged || u.selectionSet) this.tell();
  }

  private refresh(): void {
    this.matches = findAll(this.cm.state.doc.toString(), this.words);
  }

  private tell(): void {
    const { from, to } = this.cm.state.selection.main;
    this.report(this.matches.length, matchAt(this.matches, from, to));
  }

  private topOfScreen(): number {
    const box = this.cm.scrollDOM.getBoundingClientRect();
    return this.cm.lineBlockAtHeight(box.top - this.cm.documentTop).from;
  }

  private onScreen(pos: number, edge: number): boolean {
    const at = this.cm.coordsAtPos(pos);
    const box = this.cm.scrollDOM.getBoundingClientRect();
    return !!at && at.top >= box.top + edge && at.bottom <= box.bottom - edge;
  }
}
