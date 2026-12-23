// Finding words in a text, and moving between the matches. Plain functions, used for editing and for Reading view alike.

export interface Match {
  from: number;
  to: number;
}

/** The words as a pattern: every character stands for itself. */
export const patternOf = (query: string): string => query.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');

/** Every match, in order, not overlapping. Capital letters are ignored. */
export function findAll(text: string, query: string): Match[] {
  if (!query) return [];
  const out: Match[] = [];
  // Not `toLowerCase` on both: that changes the length of some letters, and the places after them would be off.
  for (const m of text.matchAll(new RegExp(patternOf(query), 'giu'))) out.push({ from: m.index, to: m.index + m[0].length });
  return out;
}

/** The first match at or after a place, else the first of all: finding wraps around. -1 when there are none. */
export function matchFrom(matches: Match[], place: number): number {
  let lo = 0;
  let hi = matches.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (matches[mid]!.from < place) lo = mid + 1;
    else hi = mid;
  }
  return matches.length ? lo % matches.length : -1;
}

/** The match that is exactly this stretch of text, or -1. */
export function matchAt(matches: Match[], from: number, to: number): number {
  const i = matchFrom(matches, from);
  return i >= 0 && matches[i]!.from === from && matches[i]!.to === to ? i : -1;
}

/** The next match after a stretch of text (`dir` 1), or the one before it (-1), wrapping around. */
export function step(matches: Match[], at: Match, dir: 1 | -1): number {
  if (!matches.length) return -1;
  if (dir === 1) return matchFrom(matches, at.to);
  const i = matchFrom(matches, at.from);
  // `matchFrom` wraps to 0 when nothing is at or after the place: then the last match is the one before it.
  const before = matches[i]!.from < at.from ? matches.length - 1 : i - 1;
  return (before + matches.length) % matches.length;
}

/** What the bar says: nothing for an empty box, and "2 of 4" while on a match. */
export function countText(query: string, total: number, at: number): string {
  if (!query) return '';
  if (!total) return 'No matches';
  if (at < 0) return total === 1 ? '1 match' : `${total} matches`;
  return `${at + 1} of ${total}`;
}

/** Selected text the box can start with: some words on one line. */
export const wordsOf = (selected: string): string => (/[\r\n]/.test(selected) || !selected.trim() ? '' : selected);
