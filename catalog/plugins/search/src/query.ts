// The matcher: what the search box means, and where a note matches it. Pure, so it is tested without the app.

export interface Query {
  /** The words and "quoted phrases", as typed and without repeats. */
  terms: string[];
  matchCase: boolean;
}

/** A piece of a shown line; `hit` marks the part that matched. */
export interface Part {
  text: string;
  hit: boolean;
}

export interface LineHit {
  /** The line in the note, from 0. */
  line: number;
  parts: Part[];
}

/** Longest text shown for one line. A session note can hold a whole reply on one line. */
export const MAX_SHOWN = 240;
/** How much of a cut line is kept before its first match. */
const LEAD = 60;

/** Words match in any order; "quotes" keep a phrase together. A quote still being typed runs to the end. */
export function parseQuery(text: string, matchCase = false): Query {
  const terms = new Map<string, string>();
  for (const m of text.matchAll(/"([^"]*)(?:"|$)|([^\s"]+)/g)) {
    const term = (m[1] ?? m[2]).trim().replace(/\s+/g, ' ');
    if (term) terms.set(matchCase ? term : term.toLowerCase(), term);
  }
  return { terms: [...terms.values()], matchCase };
}

const source = (term: string) => term.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&').replace(/ /g, '[^\\S\\r\\n]+');

export interface Matcher {
  /** Which of `missing` (all terms at first) are not in this text either. */
  missing(text: string, missing?: RegExp[]): RegExp[];
  /** The lines of a text that hold any of the terms. */
  lines(text: string): LineHit[];
  /** The same text cut at every match, and not shortened. */
  mark(text: string): Part[];
}

/** Compiles a query once for many notes. */
export function compile(query: Query): Matcher {
  // A regular expression ignores case without changing the text's length, which lower-casing can ("İ").
  const flags = query.matchCase ? 'u' : 'iu';
  const each = query.terms.map((t) => new RegExp(source(t), flags));
  // The longest first, so "offline" is marked whole when "off" is searched too. With no terms it matches nothing.
  const any = new RegExp([...query.terms].sort((a, b) => b.length - a.length).map(source).join('|') || '(?!)', `g${flags}`);
  const rangesIn = (text: string) => [...text.matchAll(any)].map((m): [number, number] => [m.index, m.index + m[0].length]);
  return {
    missing: (text, missing = each) => missing.filter((re) => !re.test(text)),
    lines: (text) => {
      const hits: LineHit[] = [];
      text.split(/\r?\n/).forEach((line, i) => {
        const ranges = rangesIn(line);
        if (ranges.length) hits.push({ line: i, parts: shorten(line, ranges) });
      });
      return hits;
    },
    mark: (text) => cut(text, rangesIn(text), 0, text.length),
  };
}

/** The lines of one text to show, or none when a term is missing from it. */
export function matcher(query: Query): (text: string) => LineHit[] {
  const m = compile(query);
  return (text) => (m.missing(text).length ? [] : m.lines(text));
}

/** Splits a line at its matches, cut to `MAX_SHOWN` characters around the first one. */
function shorten(line: string, ranges: [number, number][]): Part[] {
  let from = line.length - line.trimStart().length;
  let to = line.trimEnd().length;
  if (to - from > MAX_SHOWN) {
    from = wordStart(line, Math.max(from, ranges[0][0] - LEAD), ranges[0][0]);
    to = Math.min(to, Math.max(from + MAX_SHOWN, ranges[0][1]));
  }
  const dots = (missing: string): Part[] => (missing.trim() ? [{ text: '…', hit: false }] : []);
  return [...dots(line.slice(0, from)), ...cut(line, ranges, from, to), ...dots(line.slice(to))];
}

/** The text between `from` and `to`, cut at its matches. */
function cut(text: string, ranges: [number, number][], from: number, to: number): Part[] {
  const parts: Part[] = [];
  const add = (piece: string, hit: boolean) => void (piece && parts.push({ text: piece, hit }));
  let at = from;
  for (const [a, b] of ranges) {
    if (a >= to) break;
    add(text.slice(at, a), false);
    add(text.slice(a, Math.min(b, to)), true);
    at = Math.min(b, to);
  }
  add(text.slice(at, to), false);
  return parts;
}

/** The start of the first whole word at or after `from`, or `from` when there is none before the match. */
function wordStart(line: string, from: number, match: number): number {
  if (from === 0 || /\s/.test(line[from - 1])) return from;
  const space = line.slice(from, match).search(/\s/);
  return space < 0 ? from : from + space + 1;
}
