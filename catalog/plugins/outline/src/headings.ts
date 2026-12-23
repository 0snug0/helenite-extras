// The headings of a note as the pane lists them, and which one is at the top. Pure.

export interface Heading {
  heading: string;
  level: number;
  position: { start: { line: number } };
}

export interface Entry {
  /** Its place in the list: two equal headings stay two entries. */
  id: string;
  /** The heading as read, without markdown marks. */
  text: string;
  /** The heading as written, which a drawn heading carries too. */
  raw: string;
  level: number;
  /** Its line in the note, from 0. */
  line: number;
}

/** Markdown read as plain words: link and emphasis marks go, the words stay. */
export function plain(s: string): string {
  // Code spans are set aside first, so marks written inside one are kept.
  const code: string[] = [];
  return s
    .replace(/`([^`]+)`/g, (_, c: string) => `\u0000${code.push(c) - 1}\u0000`)
    .replace(/%%.*?%%|<!--.*?-->|<\/?[A-Za-z][^>]*>/g, '')
    .replace(/!?\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2')
    .replace(/!?\[\[([^\]]*)\]\]/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|~~|==)(.+?)\1/g, '$2')
    .replace(/(?<![\w\\])([*_])(?!\s)(.+?)(?<!\s)\1(?!\w)/g, '$2')
    .replace(/\s+\^[\w-]+$/, '')
    .replace(/\u0000(\d+)\u0000/g, (_, i: string) => code[Number(i)]!)
    .trim();
}

/** A trailing run of `#` closes a heading and is not part of it. */
const bare = (s: string): string => s.replace(/(^|\s+)#+\s*$/, '').trim();

export function entries(headings: readonly Heading[]): Entry[] {
  return headings.map((h, i) => {
    const raw = bare(h.heading);
    return { id: String(i), text: plain(raw) || raw || 'Untitled heading', raw, level: h.level, line: h.position.start.line };
  });
}

/**
 * Which entry each drawn heading is, in order. Matched by level and words, so a heading that is drawn but not listed
 * (or listed but not drawn) does not shift the ones after it. -1 for one that is not listed.
 */
export function match(list: readonly Entry[], drawn: readonly { level: number; raw: string }[]): number[] {
  let from = 0;
  return drawn.map((d) => {
    const raw = bare(d.raw);
    const i = list.findIndex((e, at) => at >= from && e.level === d.level && e.raw === raw);
    if (i >= 0) from = i + 1;
    return i;
  });
}

/** The last entry that starts at or above `top` (lines, or pixels from the top); the first when none does. */
export function current(starts: readonly { at: number; index: number }[], top: number): number {
  let found = -1;
  for (const s of starts) if (s.at <= top) found = s.index;
  return found >= 0 ? found : (starts[0]?.index ?? -1);
}
