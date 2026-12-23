// Bold, italic, strikethrough, highlight and code: put the marks on, or take them away.
import { Change, Edit, Line, Selection, lineAt, linesOf, mapPos, prefixLength, tidy } from './edit';
import { Span, spansOf } from './spans';

export type Mark = 'bold' | 'italic' | 'strike' | 'highlight' | 'code';
const SIGN: Record<Mark, string> = { bold: '**', italic: '*', strike: '~~', highlight: '==', code: '`' };

/** A stretch of one line that the press is about, in line offsets. */
interface Part { line: Line; spans: Span[]; from: number; to: number }
/** What one selection asked for: its parts, or the empty spot where there is no word. */
interface Target { sel: Selection; parts: Part[]; spot?: number }

export function toggleMark(doc: string, selections: Selection[], mark: Mark): Edit {
  const targets = selections.map((sel) => targetOf(doc, sel));
  const parts = targets.flatMap((t) => t.parts);
  const off = parts.length > 0 && parts.every((p) => isOn(p, mark));
  const changes: Change[] = [];
  if (off) for (const p of parts) remove(p, mark, changes);
  else for (const p of merged(parts.filter((p) => !isOn(p, mark)), mark)) add(p, mark, changes);
  for (const t of targets) if (t.spot !== undefined) empty(doc, t, mark, changes);
  const all = tidy(changes);

  const next = targets.map((t): Selection => {
    const { anchor, head } = t.sel;
    if (t.spot !== undefined) {
      const at = emptyPair(doc, t.spot, mark) ? mapPos(all, t.spot, -1) : mapPos(all, t.spot, -1) + SIGN[mark].length;
      return { anchor: at, head: at };
    }
    if (!t.parts.length) return { anchor: mapPos(all, anchor, 1), head: mapPos(all, head, 1) };
    const first = t.parts[0];
    const last = t.parts[t.parts.length - 1];
    if (anchor === head) {
      // The cursor keeps its place in the word, inside the marks.
      const at = mapPos(all, anchor, anchor === first.line.from + first.from ? 1 : -1);
      return { anchor: at, head: at };
    }
    const from = mapPos(all, first.line.from + first.from, 1);
    const to = Math.max(from, mapPos(all, last.line.from + last.to, -1));
    return anchor < head ? { anchor: from, head: to } : { anchor: to, head: from };
  });
  return { changes: all, selections: next };
}

function targetOf(doc: string, sel: Selection): Target {
  if (sel.anchor !== sel.head) {
    const lo = Math.min(sel.anchor, sel.head);
    const hi = Math.max(sel.anchor, sel.head);
    const parts: Part[] = [];
    for (const line of linesOf(doc, sel)) {
      let from = Math.max(lo - line.from, prefixLength(line.text));
      let to = Math.min(hi - line.from, line.text.length);
      while (from < to && /\s/.test(line.text[from])) from++;
      while (to > from && /\s/.test(line.text[to - 1])) to--;
      if (from < to) parts.push({ line, spans: spansOf(line.text), from, to });
    }
    return { sel, parts };
  }
  const line = lineAt(doc, sel.head);
  const prefix = prefixLength(line.text);
  const at = Math.max(sel.head - line.from, prefix);
  const word = wordAround(line.text, at, prefix);
  if (word) return { sel, parts: [{ line, spans: spansOf(line.text), ...word }] };
  return { sel, parts: [], spot: line.from + at };
}

function wordAround(text: string, at: number, min: number): { from: number; to: number } | null {
  for (const m of text.matchAll(/[\p{L}\p{M}\p{N}_]+(?:['’][\p{L}\p{M}\p{N}_]+)*/gu)) {
    let from = m.index!;
    let to = from + m[0].length;
    while (text[from] === '_') from++;
    while (to > from && text[to - 1] === '_') to--;
    if (from >= min && from < to && from <= at && at <= to) return { from, to };
  }
  return null;
}

/** The span of this kind that holds the whole part, marks included. */
const holder = (p: Part, mark: Mark): Span | undefined => p.spans.find((s) => s.kind === mark && s.from <= p.from && p.to <= s.to);

/** The spans of this kind inside the part. */
const inside = (p: Part, mark: Mark): Span[] => p.spans.filter((s) => s.kind === mark && s.from >= p.from && s.to <= p.to);

/** Held by one marked stretch, or made only of marked stretches and the space between them. */
function isOn(p: Part, mark: Mark): boolean {
  if (holder(p, mark)) return true;
  const spans = inside(p, mark);
  if (!spans.length) return false;
  for (let i = p.from; i < p.to; i++) {
    if (/[\p{L}\p{N}]/u.test(p.line.text[i]) && !spans.some((s) => i >= s.from && i < s.to)) return false;
  }
  return true;
}

function unmark(p: Part, span: Span, changes: Change[]): void {
  changes.push({ from: p.line.from + span.from, to: p.line.from + span.start, insert: '' });
  changes.push({ from: p.line.from + span.end, to: p.line.from + span.to, insert: '' });
}

function remove(p: Part, mark: Mark, changes: Change[]): void {
  const held = holder(p, mark);
  for (const span of held ? [held] : inside(p, mark)) unmark(p, span, changes);
}

/**
 * Widens the part so the new marks cross no other: a mark, link or code half inside is taken whole, and a stretch of
 * the same kind right next to it is joined.
 */
function widen(p: Part, mark: Mark): Part {
  let { from, to } = p;
  for (let again = true; again;) {
    again = false;
    for (const s of p.spans) {
      const touches = s.kind === mark && (s.to === from || s.from === to);
      const overlaps = s.from < to && s.to > from;
      const within = from >= s.start && to <= s.end && !(s.kind === 'code' && mark !== 'code');
      const around = from <= s.from && to >= s.to;
      if (around || (!touches && (!overlaps || within))) continue;
      from = Math.min(from, s.from);
      to = Math.max(to, s.to);
      again = true;
    }
  }
  return { ...p, from, to };
}

function merged(parts: Part[], mark: Mark): Part[] {
  const out: Part[] = [];
  for (const p of parts.map((x) => widen(x, mark)).sort((a, b) => a.line.from + a.from - (b.line.from + b.from))) {
    const last = out[out.length - 1];
    if (last && last.line.from === p.line.from && p.from <= last.to) last.to = Math.max(last.to, p.to);
    else out.push(p);
  }
  return out;
}

function add(p: Part, mark: Mark, changes: Change[]): void {
  let open = SIGN[mark];
  let close = open;
  if (mark === 'code') {
    // A backtick inside needs a longer fence.
    const text = p.line.text.slice(p.from, p.to);
    const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((r) => r.length));
    const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
    open = '`'.repeat(longest + 1) + pad;
    close = pad + '`'.repeat(longest + 1);
  }
  changes.push({ from: p.line.from + p.from, to: p.line.from + p.from, insert: open });
  if (mark !== 'code') for (const span of inside(p, mark)) unmark(p, span, changes);
  changes.push({ from: p.line.from + p.to, to: p.line.from + p.to, insert: close });
}

/** The cursor already sits between an empty pair of these marks. */
function emptyPair(doc: string, at: number, mark: Mark): boolean {
  const char = SIGN[mark][0];
  let n = 0;
  while (doc[at - n - 1] === char && doc[at + n] === char) n++;
  if (mark === 'italic') return n % 2 === 1;
  return n >= SIGN[mark].length;
}

/** No word at the cursor: an empty pair to type in, or the pair that is there goes. */
function empty(doc: string, t: Target, mark: Mark, changes: Change[]): void {
  const at = t.spot!;
  const n = SIGN[mark].length;
  if (emptyPair(doc, at, mark)) changes.push({ from: at - n, to: at, insert: '' }, { from: at, to: at + n, insert: '' });
  else changes.push({ from: at, to: at, insert: SIGN[mark] + SIGN[mark] });
}
