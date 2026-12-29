// Text of a line, as a note's row and a click in the editor read it. Pure.

/** A line without the marks that only shape it, so a row reads as words. */
export function lineText(line: string): string {
  return line.replace(/^\s*(?:>\s*)*(?:#{1,6}\s+|(?:[-*+]|\d+[.)])\s+(?:\[.\]\s+)?)?/, '').trim();
}

/** The tag that covers column `ch`, with its `#`, and where it is on the line. */
export function tagAt(line: string, ch: number): { tag: string; from: number; to: number } | null {
  for (const m of line.matchAll(/#[\p{L}\p{M}\p{N}_\-/]+/gu)) {
    const from = m.index;
    const to = from + m[0].length;
    if (ch >= from && ch < to) return { tag: m[0], from, to };
  }
  return null;
}
