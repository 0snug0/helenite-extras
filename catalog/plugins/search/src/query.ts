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

/** Compiles a query once for many notes. The result gives the lines to show, or none when a term is missing from the note. */
export function matcher(query: Query): (text: string) => LineHit[] {
  if (!query.terms.length) return () => [];
  // A regular expression ignores case without changing the text's length, which lower-casing can ("İ").
  const flags = query.matchCase ? 'u' : 'iu';
  const each = query.terms.map((t) => new RegExp(source(t), flags));
  // The longest first, so "offline" is marked whole when "off" is searched too.
  const any = new RegExp([...query.terms].sort((a, b) => b.length - a.length).map(source).join('|'), `g${flags}`);
  return (text) => {
    if (!each.every((re) => re.test(text))) return [];
    const hits: LineHit[] = [];
    text.split(/\r?\n/).forEach((line, i) => {
      const ranges = [...line.matchAll(any)].map((m): [number, number] => [m.index, m.index + m[0].length]);
      if (ranges.length) hits.push({ line: i, parts: shorten(line, ranges) });
    });
    return hits;
  };
}

/** Splits a line at its matches, cut to `MAX_SHOWN` characters around the first one. */
function shorten(line: string, ranges: [number, number][]): Part[] {
  let from = line.length - line.trimStart().length;
  let to = line.trimEnd().length;
  if (to - from > MAX_SHOWN) {
    from = wordStart(line, Math.max(from, ranges[0][0] - LEAD), ranges[0][0]);
    to = Math.min(to, Math.max(from + MAX_SHOWN, ranges[0][1]));
  }
  const parts: Part[] = [];
  const add = (text: string, hit: boolean) => void (text && parts.push({ text, hit }));
  let at = from;
  if (line.slice(0, from).trim()) add('…', false);
  for (const [a, b] of ranges) {
    if (a >= to) break;
    add(line.slice(at, a), false);
    add(line.slice(a, Math.min(b, to)), true);
    at = Math.min(b, to);
  }
  add(line.slice(at, to), false);
  if (line.slice(to).trim()) add('…', false);
  return parts;
}

/** The start of the first whole word at or after `from`, or `from` when there is none before the match. */
function wordStart(line: string, from: number, match: number): number {
  if (from === 0 || /\s/.test(line[from - 1])) return from;
  const space = line.slice(from, match).search(/\s/);
  return space < 0 ? from : from + space + 1;
}
