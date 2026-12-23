// Text and selections as offsets: what every command takes in and gives back. No editor here.

export interface Selection { anchor: number; head: number }
export interface Change { from: number; to: number; insert: string }
export interface Edit { changes: Change[]; selections: Selection[] }

export interface Line { from: number; to: number; text: string }

export function lineAt(doc: string, pos: number): Line {
  const from = doc.lastIndexOf('\n', pos - 1) + 1;
  const end = doc.indexOf('\n', pos);
  const to = end === -1 ? doc.length : end;
  return { from: pos === 0 ? 0 : from, to, text: doc.slice(pos === 0 ? 0 : from, to) };
}

/** The lines a selection touches. A selection that ends at a line's start does not take that line. */
export function linesOf(doc: string, sel: Selection): Line[] {
  const from = Math.min(sel.anchor, sel.head);
  let to = Math.max(sel.anchor, sel.head);
  if (to > from && doc[to - 1] === '\n') to--;
  const lines = [lineAt(doc, from)];
  while (lines[lines.length - 1].to < to) lines.push(lineAt(doc, lines[lines.length - 1].to + 1));
  return lines;
}

/** How much of a line is quote, list, checkbox or heading signs (and indentation): marks go after it. */
export function prefixLength(line: string): number {
  return /^[ \t]*(?:>[ \t]*)*(?:(?:[-*+]|\d+[.)])(?:[ \t]+|$)(?:\[.\](?:[ \t]+|$))?)?(?:#{1,6}(?:[ \t]+|$))?/.exec(line)![0].length;
}

/** Sorted by place, an insertion before a removal that starts there, and each one once. */
export function tidy(changes: Change[]): Change[] {
  const seen = new Set<string>();
  return [...changes]
    .sort((a, b) => a.from - b.from || a.to - b.to)
    .filter((c) => {
      const key = `${c.from}:${c.to}:${c.insert}`;
      return !seen.has(key) && !!seen.add(key);
    });
}

/** Where `pos` ends up. `assoc` 1 stays after text inserted there, -1 before it. */
export function mapPos(changes: Change[], pos: number, assoc: 1 | -1): number {
  let delta = 0;
  for (const c of changes) {
    if (c.to < pos || (c.to === pos && (c.from < c.to || assoc > 0))) delta += c.insert.length - (c.to - c.from);
    else if (c.from < pos) return c.from + delta + (assoc > 0 ? c.insert.length : 0);
  }
  return pos + delta;
}

export function applyChanges(doc: string, changes: Change[]): string {
  let out = '';
  let at = 0;
  for (const c of changes) {
    out += doc.slice(at, c.from) + c.insert;
    at = c.to;
  }
  return out + doc.slice(at);
}
