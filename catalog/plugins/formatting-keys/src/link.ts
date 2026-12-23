// Insert link: `[text](address)` around the words, or take the link off again.
import { Change, Edit, Selection, lineAt, linesOf, mapPos, prefixLength, tidy } from './edit';
import { spansOf } from './spans';

/** The clipboard's text if it is one web address and nothing else. */
export function webAddress(text: string | null | undefined): string | null {
  const t = (text ?? '').trim();
  return /^https?:\/\/[^\s<>]+$/i.test(t) ? t : null;
}

/** An address a markdown link can hold: brackets that do not pair up would end it early. */
function safe(url: string): string {
  let depth = 0;
  for (const c of url) {
    if (c === '(') depth++;
    else if (c === ')' && --depth < 0) break;
  }
  return depth === 0 ? url : url.replace(/\(/g, '%28').replace(/\)/g, '%29');
}

/** Where a selection goes after the changes: a place in the old text, and how far into what was inserted there. */
interface Spot { at: number; assoc: 1 | -1; plus: number }
const spot = (at: number, assoc: 1 | -1, plus = 0): Spot => ({ at, assoc, plus });

export function insertLink(doc: string, selections: Selection[], clipboard?: string | null): Edit {
  const url = webAddress(clipboard);
  const address = url ? safe(url) : '';
  const changes: Change[] = [];
  const spots: [Spot, Spot][] = [];
  const cursor = (s: Spot): void => void spots.push([s, s]);

  /** The link around [from, to) of the line, if there is one. */
  const linkAt = (from: number, to: number): boolean => {
    const line = lineAt(doc, from);
    const link = spansOf(line.text).find((s) => s.kind === 'link' && line.text[s.from] === '[' && s.from <= from - line.from && to - line.from <= s.to);
    if (!link) return false;
    changes.push({ from: line.from + link.from, to: line.from + link.start, insert: '' });
    changes.push({ from: line.from + link.end, to: line.from + link.to, insert: '' });
    spots.push([spot(line.from + link.start, 1), spot(line.from + link.end, -1)]);
    return true;
  };

  for (const sel of selections) {
    const lo = Math.min(sel.anchor, sel.head);
    const hi = Math.max(sel.anchor, sel.head);
    if (lo === hi) {
      if (linkAt(lo, lo) && spots.length) {
        const [start] = spots.pop()!;
        cursor(lo < start.at ? start : spot(lo, -1));
        continue;
      }
      const line = lineAt(doc, lo);
      const at = Math.max(lo, line.from + prefixLength(line.text));
      changes.push({ from: at, to: at, insert: `[](${address})` });
      cursor(spot(at, -1, 1));
      continue;
    }
    for (const line of linesOf(doc, sel)) {
      let from = Math.max(lo - line.from, prefixLength(line.text));
      let to = Math.min(hi - line.from, line.text.length);
      while (from < to && /\s/.test(line.text[from])) from++;
      while (to > from && /\s/.test(line.text[to - 1])) to--;
      if (from >= to) continue;
      const a = line.from + from;
      const b = line.from + to;
      if (linkAt(a, b)) continue;
      const own = webAddress(line.text.slice(from, to));
      if (own) {
        // A selected address becomes the link's address, ready for its words.
        changes.push({ from: a, to: b, insert: `[](${safe(own)})` });
        cursor(spot(a, -1, 1));
        continue;
      }
      changes.push({ from: a, to: a, insert: '[' }, { from: b, to: b, insert: `](${address})` });
      cursor(url ? spot(b, 1) : spot(b, -1, 2));
    }
  }

  const all = tidy(changes);
  const place = (s: Spot): number => mapPos(all, s.at, s.assoc) + s.plus;
  return { changes: all, selections: spots.map(([a, b]) => ({ anchor: place(a), head: place(b) })) };
}
