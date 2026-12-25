// The headings of a note, what each one holds, and what a folded one hides. Pure.

export interface Heading {
  level: number;
  /** As written, without the marks around it. */
  text: string;
  /** Its first and last line, from 0: they differ only for a heading underlined with === or ---. */
  line: number;
  last: number;
  /** The last line with something on it before the next heading of the same or a higher level; `last` for an empty section. */
  end: number;
}

const FENCE = /^\s*(`{3,}|~{3,})(.*)$/;
const ATX = /^ {0,3}(#{1,6})(?:[ \t]+(.*))?$/;
const UNDERLINE = /^ {0,3}(=+|-+)[ \t]*$/;
const LIST = /^\s*(?:[-*+]|\d+[.)])(?:\s|$)/;
/** Lines that cannot be the text of an underlined heading: a quote, a table, an indented code line, a rule. */
const NOT_TEXT = /^(?: {0,3}[>|<]| {4}|\t| {0,3}(?:[-*_][ \t]*){3,}$)/;

/** The words of a heading, compared the same way however it is spaced or closed with `#`. */
export const words = (s: string): string => s.replace(/(^|\s+)#+\s*$/, '').trim().replace(/\s+/g, ' ');

/** What a multi-line block that starts on this line ends with, or null. Headings are not looked for inside one. */
function opens(line: string): RegExp | null {
  const fence = FENCE.exec(line);
  if (fence && !(fence[1]![0] === '`' && fence[2]!.includes('`'))) return new RegExp(`^\\s*\\${fence[1]![0]}{${fence[1]!.length},}\\s*$`);
  const rest = line.trim();
  if (rest.startsWith('$$') && !rest.includes('$$', 2)) return /\$\$/;
  if (rest.startsWith('%%') && !rest.includes('%%', 2)) return /%%/;
  if (rest.startsWith('<!--') && !rest.includes('-->', 4)) return /-->/;
  return null;
}

export function headings(lines: readonly string[]): Heading[] {
  const found: Heading[] = [];
  const add = (level: number, text: string, line: number, last: number): void => void found.push({ level, text: words(text), line, last, end: last });
  let closes: RegExp | null = null;
  let inList = false;
  /** Where the paragraph being read starts, or -1. */
  let text = -1;
  let at = 0;
  if (/^---[ \t]*$/.test(lines[0] ?? '')) {
    const end = lines.findIndex((l, i) => i > 0 && /^(?:---|\.\.\.)[ \t]*$/.test(l));
    if (end > 0) at = end + 1;
  }
  for (; at < lines.length; at++) {
    const line = lines[at]!;
    if (closes) {
      if (closes.test(line)) closes = null;
      continue;
    }
    if (!line.trim()) {
      text = -1;
      continue;
    }
    const inItem = inList && /^(?: {2}|\t)/.test(line);
    closes = opens(line);
    if (closes) {
      text = -1;
      continue;
    }
    const atx = inItem ? null : ATX.exec(line);
    if (atx) {
      add(atx[1]!.length, atx[2] ?? '', at, at);
      inList = false;
      text = -1;
    } else if (text >= 0 && UNDERLINE.test(line)) {
      add(line.trim()[0] === '=' ? 1 : 2, lines.slice(text, at).join(' '), text, at);
      text = -1;
    } else if (LIST.test(line)) {
      inList = true;
      text = -1;
    } else {
      // A line right under a list item still belongs to it.
      if (!inItem && !lines[at - 1]?.trim()) inList = false;
      if (inList || NOT_TEXT.test(line)) text = -1;
      else if (text < 0) text = at;
    }
  }
  found.forEach((h, i) => {
    const next = found.findIndex((o, j) => j > i && o.level <= h.level);
    let end = (next < 0 ? lines.length : found[next]!.line) - 1;
    while (end > h.last && !lines[end]!.trim()) end--;
    h.end = Math.max(end, h.last);
  });
  return found;
}

/** Names each heading by level, text and which one of that name it is, so a fold is found again in a changed note. */
export function keys(list: readonly { level: number; text: string }[]): string[] {
  const seen = new Map<string, number>();
  return list.map((h) => {
    const name = `${h.level} ${h.text}`;
    const nth = seen.get(name) ?? 0;
    seen.set(name, nth + 1);
    return `${nth} ${name}`;
  });
}

/** A single title at the top: the first heading, when no other is at its level or above. Folding it would leave one line. */
export const hasTitle = (levels: readonly number[]): boolean => levels.length > 0 && levels.slice(1).every((l) => l > levels[0]!);

/**
 * The drawn blocks of a note, in order: a heading's level, null for any other block, and 0 for what belongs to the note as
 * a whole (its footnotes), which ends every section.
 */
export type Block = number | null;

const ends = (block: Block | undefined, level: number): boolean => block === undefined || (block !== null && block <= level);

/** Nothing is drawn between this heading and the next of its level or above. */
export const isEmpty = (blocks: readonly Block[], at: number): boolean => ends(blocks[at + 1], blocks[at]!);

/** Which blocks the folded headings hide: all up to the next heading of the same or a higher level. */
export function hidden(blocks: readonly Block[], folded: ReadonlySet<number>): boolean[] {
  let cut = -1;
  return blocks.map((block, i) => {
    if (cut >= 0 && ends(block, cut)) cut = -1;
    const hide = cut >= 0;
    if (!hide && block && folded.has(i)) cut = block;
    return hide;
  });
}

/** The folded headings that hide this block, one inside the other. */
export function hiders(blocks: readonly Block[], folded: ReadonlySet<number>, at: number): number[] {
  const found: number[] = [];
  let level = Infinity;
  for (let i = at; i >= 0 && level > 0; i--) {
    const block = blocks[i];
    if (block === null || block === undefined || block >= level) continue;
    if (i !== at && folded.has(i)) found.push(i);
    level = block;
  }
  return found;
}

/**
 * Which of the note's headings each drawn one is, in order; -1 for none. Matched by level and words, so one that is
 * drawn but not listed, or listed but not drawn, does not shift the ones after it.
 */
export function match(list: readonly { level: number; text: string }[], drawn: readonly { level: number; text: string }[]): number[] {
  let from = 0;
  return drawn.map((d) => {
    const i = list.findIndex((h, at) => at >= from && h.level === d.level && h.text === d.text);
    if (i >= 0) from = i + 1;
    return i;
  });
}
