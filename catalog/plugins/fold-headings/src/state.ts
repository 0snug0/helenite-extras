// Folds in the editor's state. Each tab has one editor, also while you read, so its folds are the tab's.
import { foldEffect, foldedRanges, unfoldEffect } from '@codemirror/language';
import { EditorSelection, EditorState, MapMode, Transaction, type Extension, type StateEffect, type Text, type TransactionSpec } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { hasTitle, headings, keys, type Heading } from './sections';

/** A heading with its places in the text. Folding it hides from `head`, the end of its line, to `to`. */
export interface Section extends Heading {
  from: number;
  head: number;
  to: number;
  key: string;
}

interface Range {
  from: number;
  to: number;
}

const known = new WeakMap<Text, Section[]>();

export function sections(doc: Text): Section[] {
  let list = known.get(doc);
  if (!list) {
    const all = headings(doc.toJSON());
    const names = keys(all);
    list = all.map((h, i) => ({ ...h, key: names[i]!, from: doc.line(h.line + 1).from, head: doc.line(h.last + 1).to, to: doc.line(h.end + 1).to }));
    known.set(doc, list);
  }
  return list;
}

export const canFold = (s: Section): boolean => s.to > s.head;

function ranges(state: EditorState): Range[] {
  const found: Range[] = [];
  foldedRanges(state).between(0, state.doc.length, (from, to) => void found.push({ from, to }));
  return found;
}

export function foldedSections(state: EditorState): Section[] {
  const at = new Set(ranges(state).map((r) => r.from));
  return at.size ? sections(state.doc).filter((s) => canFold(s) && at.has(s.head)) : [];
}

const fold = (s: Section): StateEffect<Range> => foldEffect.of({ from: s.head, to: s.to });
const unfold = (r: Range): StateEffect<Range> => unfoldEffect.of({ from: r.from, to: r.to });

/** Folds these sections. A cursor in one goes to the end of its heading: left inside, it would open the fold again. */
export function foldSpec(state: EditorState, list: readonly Section[]): TransactionSpec {
  const out = (pos: number): number => list.reduce((p, s) => (pos > s.head && pos <= s.to ? Math.min(p, s.head) : p), pos);
  const { selection } = state;
  const moved = EditorSelection.create(selection.ranges.map((r) => (out(r.from) === r.from && out(r.to) === r.to ? r : EditorSelection.cursor(out(r.from)))), selection.mainIndex);
  return { effects: list.map(fold), ...(moved.eq(selection) ? {} : { selection: moved }) };
}

export function unfoldSpec(state: EditorState, list?: readonly Section[]): TransactionSpec {
  const heads = list && new Set(list.map((s) => s.head));
  return { effects: ranges(state).filter((r) => !heads || heads.has(r.from)).map(unfold) };
}

/** What Fold all headings folds: every section but the one of a single title at the top. */
export function allSections(state: EditorState): Section[] {
  const list = sections(state.doc);
  return list.slice(hasTitle(list.map((s) => s.level)) ? 1 : 0).filter(canFold);
}

const hiding = (state: EditorState, from: number, to: number): Range[] => ranges(state).filter((r) => to > r.from && from <= r.to);

/** Opens every fold over a line of the note, from 0. Null when it is in none. */
export function revealSpec(state: EditorState, line: number): TransactionSpec | null {
  if (line < 0 || line >= state.doc.lines) return null;
  const { from } = state.doc.line(line + 1);
  const over = hiding(state, from, from);
  return over.length ? { effects: over.map(unfold) } : null;
}

/** The sections that are folded once `tr` has changed the text. */
function after(tr: Transaction): Section[] {
  const now = sections(tr.newDoc);
  const before = foldedSections(tr.startState);
  // Written from outside, such as by an agent: the text may be put back in one piece, so the headings go by name.
  if (tr.annotation(Transaction.userEvent) === undefined) return named(now, before.map((s) => s.key));
  // What you type stays in sight: a change in what a heading hides opens it, also one that has just become part of it.
  const touched = (from: number, to: number, s: Section): boolean => to > s.head && from <= s.to;
  return before.flatMap((s) => {
    const at = tr.changes.mapPos(s.from, 1, MapMode.TrackAfter);
    const is = at === null ? undefined : now.find((n) => n.from <= at && at <= n.head);
    if (!is) return [];
    let inside = false;
    tr.changes.iterChangedRanges((from, to, newFrom, newTo) => (inside ||= touched(from, to, s) || touched(newFrom, newTo, is)));
    return inside ? [] : [is];
  });
}

/**
 * End, or a click after the "…", puts the cursor behind the hidden text, where typing would add to what you cannot see.
 * It goes to the end of the heading instead.
 */
export const stayInHeading: Extension = EditorState.transactionFilter.of((tr) => {
  const at = tr.selection?.main;
  if (!at?.empty || tr.docChanged || !tr.isUserEvent('select') || tr.selection!.ranges.length > 1) return tr;
  const over = ranges(tr.startState).filter((r) => r.to === at.head);
  return over.length ? [tr, { selection: { anchor: Math.min(...over.map((r) => r.from)) } }] : tr;
});

/** The step right from the end of a folded heading: to the line after what it hides. Null when it is not there. */
export function pastSpec(state: EditorState): TransactionSpec | null {
  const { main, ranges: all } = state.selection;
  const over = main.empty && all.length === 1 ? ranges(state).filter((r) => r.from === main.head) : [];
  if (!over.length) return null;
  const next = Math.max(...over.map((r) => r.to)) + 1;
  return next > state.doc.length ? {} : { selection: { anchor: next }, scrollIntoView: true, userEvent: 'select' };
}

const named = (list: readonly Section[], wanted: readonly string[]): Section[] => {
  const names = new Set(wanted);
  return list.filter((s) => names.has(s.key));
};

/**
 * Keeps the folds right as the text changes, and opens one that a jump lands in.
 * `opened` gives the folds to put back when the tab has just been given another note, else null.
 */
export function keepFolds(opened: (state: EditorState) => readonly string[] | null): Extension {
  return EditorState.transactionExtender.of((tr) => {
    if (tr.docChanged) {
      const back = opened(tr.startState);
      const mapped = foldedRanges(tr.startState).map(tr.changes);
      if (!mapped.size && !foldedRanges(tr.startState).size && !back?.length) return null;
      const want = (back ? named(sections(tr.newDoc), back) : after(tr)).filter(canFold);
      const stay = new Set<Section>();
      const effects: StateEffect<Range>[] = [];
      mapped.between(0, tr.newDoc.length, (from, to) => {
        const same = want.find((s) => s.head === from && s.to === to);
        if (same) stay.add(same);
        else effects.push(unfold({ from, to }));
      });
      return { effects: [...effects, ...want.filter((s) => !stay.has(s)).map(fold)] };
    }
    if (!tr.selection) return null;
    // The cursor put somewhere by a link, a search or a command, not moved there by hand.
    if (tr.annotation(Transaction.userEvent) !== undefined && !tr.isUserEvent('select.search')) return null;
    const { from, to, head } = tr.selection.main;
    const over = hiding(tr.startState, from, to);
    return over.length ? { effects: [...over.map(unfold), EditorView.scrollIntoView(head, { y: 'center' })] } : null;
  });
}
