// Turns what git says about one file into the lines ui.diff draws. Pure.
import type { DiffLine, DiffLineKind } from 'helenite';

/** A line with its number: in the file as it is now, or for a removed line in the file as it was. */
export type Line = { kind: DiffLineKind; text: string; n: number } | Extract<DiffLine, { kind: 'gap' }>;

/** A longer line, such as one of a minified file, is cut: drawing it whole would hold up the window. */
const LONGEST = 2000;

function clean(text: string): string {
  const line = text.endsWith('\r') ? text.slice(0, -1) : text;
  return line.length > LONGEST ? `${line.slice(0, LONGEST)}… (${(line.length - LONGEST).toLocaleString('en')} more characters)` : line;
}

/** The lines of a text; a line end at its end starts no line of its own. */
export function split(text: string): string[] {
  if (!text) return [];
  const lines = text.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/** Every line of a new or a deleted file. */
export const whole = (text: string, kind: 'added' | 'removed'): Line[] => split(text).map((l, i) => ({ kind, text: clean(l), n: i + 1 }));

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

/**
 * The lines of `git diff` for one file, with a gap where lines are left out. `total` is how many lines the file has now,
 * for the gap at the end. Null when git calls the file binary.
 */
export function parseDiff(out: string, total: number): Line[] | null {
  const lines: Line[] = [];
  const gap = (count: number) => {
    if (count > 0) lines.push({ kind: 'gap', count });
  };
  /** The first line of the file as it is now that is not accounted for yet. */
  let next = 1;
  // What the hunk still holds. Counting tells a removed "-- x" from the head of a file.
  let before = 0;
  let after = 0;
  // The number of the hunk's next line in the file as it was and as it is.
  let was = 0;
  let is = 0;
  let hunks = 0;
  for (const line of out.split('\n')) {
    if (before > 0 || after > 0) {
      const sign = line[0];
      if (sign === '\\') continue;
      if (sign === '+') after--;
      else if (sign === '-') before--;
      else {
        before--;
        after--;
      }
      const text = clean(line.slice(1));
      if (sign === '-') lines.push({ kind: 'removed', text, n: was++ });
      else {
        lines.push({ kind: sign === '+' ? 'added' : 'same', text, n: is++ });
        if (sign !== '+') was++;
      }
      continue;
    }
    const at = HUNK.exec(line);
    if (!at) {
      if (/^Binary files .* differ\r?$/.test(line)) return null;
      continue;
    }
    before = Number(at[2] ?? 1);
    after = Number(at[4] ?? 1);
    was = Number(at[1]);
    is = Number(at[3]);
    // A hunk that leaves no line names the line before it.
    const start = Number(at[3]) + (after === 0 ? 1 : 0);
    gap(start - next);
    next = start + after;
    hunks++;
  }
  if (hunks) gap(total - next + 1);
  return lines;
}
