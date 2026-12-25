// The folds of one note tab: held by its editor, drawn in reading view, and opened by a jump into one.
import { foldedRanges } from '@codemirror/language';
import type { EditorView as Editor, ViewUpdate } from '@codemirror/view';
import { EditorView } from '@codemirror/view';
import type { MarkdownView, TFile, WorkspaceLeaf } from 'obsidian';
import { ReadingFolds, type ReadingHost } from './reading';
import { allSections, canFold, foldedSections, foldSpec, revealSpec, sections, unfoldSpec, type Section } from './state';

/** What was folded in each note of each tab, by name: a tab goes back to a note as you left it. Gone with the tab. */
export class Kept {
  private tabs = new WeakMap<WorkspaceLeaf, WeakMap<TFile, readonly string[]>>();

  get(leaf: WorkspaceLeaf, file: TFile): readonly string[] {
    return this.tabs.get(leaf)?.get(file) ?? [];
  }

  set(leaf: WorkspaceLeaf, file: TFile, keys: readonly string[]): void {
    let notes = this.tabs.get(leaf);
    if (!notes) this.tabs.set(leaf, (notes = new WeakMap()));
    notes.set(file, keys);
  }
}

/** Asks what is folded over an element of the note to unfold: Find in note sends it before it goes to a match. */
export const REVEAL = 'helenite-reveal';

/** Runs `before` ahead of an object's own method. Returns what undoes it. */
function ahead(on: any, name: string, before: (arg: any) => void): () => void {
  const own = on[name];
  if (typeof own !== 'function') return () => {};
  const ours = function (this: unknown, ...args: unknown[]): unknown {
    before(args[0]);
    return own.apply(this, args);
  };
  const had = Object.hasOwn(on, name);
  on[name] = ours;
  return () => {
    if (on[name] !== ours) return;
    if (had) on[name] = own;
    else delete on[name];
  };
}

export class NoteFolds implements ReadingHost {
  private reading: ReadingFolds | null = null;
  private undo: (() => void)[] = [];
  private file: TFile | null;
  private gone = false;

  constructor(private cm: Editor, private view: MarkdownView, private kept: Kept) {
    this.file = view.file;
    // The tab is still being made: reading view comes after the editor.
    queueMicrotask(() => this.attach());
  }

  private attach(): void {
    const { previewMode } = this.view;
    if (this.gone || !previewMode) return;
    const root = previewMode.containerEl;
    this.reading = new ReadingFolds(root, this);
    const asked = (e: Event): void => this.reading?.reveal(e.target as Node);
    root.addEventListener(REVEAL, asked);
    this.undo = [
      () => root.removeEventListener(REVEAL, asked),
      // Every jump to a line, from Outline, Search or a link, ends here once the view has worked out the line.
      ahead(previewMode, 'scrollToLine', (line: number) => this.reveal(line)),
      // Helenite's own Find in note calls this right before it goes to a match, which it has marked by then.
      ahead(previewMode, 'stopScroll', () => this.revealFound(root)),
    ];
    this.reading.draw();
  }

  /** The folds to put back, when the tab has just been given another note. */
  opened(): readonly string[] | null {
    const { file, leaf } = this.view;
    return file && file !== this.file ? this.kept.get(leaf, file) : null;
  }

  updated(u: ViewUpdate): void {
    const folded = foldedRanges(u.startState) !== foldedRanges(u.state);
    if (!u.docChanged && !folded) return;
    this.file = this.view.file;
    if (this.file) this.kept.set(this.view.leaf, this.file, foldedSections(u.state).map((s) => s.key));
    if (folded && this.isReading()) this.reading?.draw();
  }

  private isReading(): boolean {
    return this.view.getMode() === 'preview';
  }

  sections(): readonly Section[] {
    return sections(this.cm.state.doc);
  }

  folded(): readonly Section[] {
    return foldedSections(this.cm.state);
  }

  /** There is a section to fold. */
  any(): boolean {
    return this.sections().some(canFold);
  }

  toggle(section: Section): void {
    const { state } = this.cm;
    this.cm.dispatch(foldedSections(state).includes(section) ? unfoldSpec(state, [section]) : foldSpec(state, [section]));
  }

  unfold(list: readonly Section[]): void {
    this.cm.dispatch(unfoldSpec(this.cm.state, list));
  }

  all(fold: boolean): void {
    const change = (): void => {
      const { state } = this.cm;
      this.cm.dispatch(fold ? foldSpec(state, allSections(state)) : unfoldSpec(state));
    };
    if (this.isReading()) this.reading?.keepPlace(change);
    else this.keepPlace(change);
  }

  /** As reading view's: the section at the top of the editor stays there. */
  private keepPlace(change: () => void): void {
    const { cm } = this;
    const top = cm.scrollDOM.getBoundingClientRect().top - cm.documentTop;
    const { from } = cm.lineBlockAtHeight(top);
    const moved = cm.scrollDOM.scrollTop > 0;
    change();
    const at = this.sections().findLast((s) => s.from <= from);
    if (!moved || !at) return;
    const over = this.folded().find((s) => at.from > s.head && at.from <= s.to) ?? at;
    cm.dispatch({ effects: EditorView.scrollIntoView(over.from, { y: 'start' }) });
  }

  private reveal(line: number): void {
    const spec = revealSpec(this.cm.state, line);
    if (spec) this.cm.dispatch(spec);
  }

  private revealFound(root: HTMLElement): void {
    const found = root.ownerDocument.defaultView?.CSS.highlights?.get('note-find-current');
    found?.forEach((range) => {
      if (root.contains(range.startContainer)) this.reading?.reveal(range.startContainer);
    });
  }

  drop(): void {
    this.gone = true;
    for (const undo of this.undo) undo();
    this.reading?.drop();
    this.reading = null;
  }
}
