// Finding notes written twice for the same meeting. Pure functions over plain note records.

export interface MeetingNote {
  path: string;
  /** File name without `.md`. */
  basename: string;
  eventId: string;
  /** YYYY-MM-DD, or ''. */
  date: string;
  /** HH:MM, or ''. */
  start: string;
  /** The file name and any aliases; the best-matching pair of titles counts. */
  titles: string[];
  attendees: string[];
  /** Created time in ms (0 when unknown). */
  ctime: number;
  /** `Part-Kept: true` or a `Part-Of` link: an intentionally separate part of a meeting. */
  part: boolean;
  /** Notes the user chose to keep separate from this one (`Merge-Kept`), as link targets. */
  keptWith: string[];
}

export type Reason = 'event-id' | 'time' | 'title';

export interface Candidate {
  a: string;
  b: string;
  reason: Reason;
  /** The title similarity, 0 to 1, whatever the reason. */
  score: number;
  /** Minutes between the start times, when both have one. */
  minutes?: number;
  date: string;
}

export interface MatchOptions {
  /** Minutes; default 20. */
  timeWindow?: number;
  /** 0 to 1; default 0.8. */
  titleThreshold?: number;
}

/** Keys of a note's frontmatter that the matcher reads. */
export interface MatchKeys {
  eventIdKey: string;
  dateKey: string;
  startKey: string;
  attendeesKey: string;
  aliasKey: string;
}

const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v).trim());
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(str) : str(v) ? [str(v)] : []).filter(Boolean);
const truthy = (v: unknown): boolean => v === true || /^(true|yes)$/i.test(str(v));

/** `[[Folder/Note#h|Alias]]` -> `folder/note`; plain text is lower-cased as is. */
export function linkTarget(link: string): string {
  const m = /^\s*!?\[\[([^\]|#]*)/.exec(link);
  return (m ? m[1] : link).trim().replace(/\.md$/i, '').toLowerCase();
}

/** Dates come as `2026-03-04`, a Date (YAML parses bare dates), or `2026-03-04T10:00`. */
export function normalizeDate(v: unknown): string {
  if (v instanceof Date && !isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  const m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(str(v));
  return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
}

/** `9:05`, `09:05`, `09:05:00`, `9:05 PM` -> `09:05` / `21:05`; anything else -> ''. */
export function normalizeTime(v: unknown): string {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]\.?m\.?)?$/i.exec(str(v));
  if (!m) return '';
  let h = Number(m[1]);
  if (m[3]) h = (h % 12) + (/^p/i.test(m[3]) ? 12 : 0);
  return h < 24 ? `${String(h).padStart(2, '0')}:${m[2]}` : '';
}

const minutesOf = (t: string): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** A note record from its path, frontmatter and created time. */
export function toMeetingNote(path: string, fm: Record<string, unknown> | undefined, ctime: number, keys: MatchKeys): MeetingNote {
  const f = fm ?? {};
  const basename = path.replace(/^.*\//, '').replace(/\.md$/i, '');
  const date = normalizeDate(f[keys.dateKey]) || normalizeDate(basename);
  return {
    path,
    basename,
    eventId: str(f[keys.eventIdKey]),
    date,
    start: normalizeTime(f[keys.startKey]),
    titles: [basename, ...list(f[keys.aliasKey])],
    attendees: list(f[keys.attendeesKey]),
    ctime,
    part: truthy(f['Part-Kept']) || list(f['Part-Of']).length > 0,
    keptWith: list(f['Merge-Kept']).map(linkTarget),
  };
}

/**
 * The comparable form of a title: lower case, a leading date (`20260304-`, `2026-03-04 `) dropped, punctuation and the
 * separators writers swap (`_ - <> : / — –` and the like) turned into spaces, spaces collapsed.
 */
export function normalizeTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\.md$/, '')
    .replace(/^\s*(\d{8}|\d{4}-\d{2}-\d{2})(?=$|[^0-9])[\s_-]*/, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function bigrams(s: string): Map<string, number> {
  const out = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i++) {
    const g = s.slice(i, i + 2);
    out.set(g, (out.get(g) ?? 0) + 1);
  }
  return out;
}

/**
 * How alike two titles are, 0 to 1: the Dice coefficient of the character pairs of their normalized forms with spaces
 * removed, so `Acme Corp` and `AcmeCorp` match. 1 when the normalized forms are equal.
 */
export function similarity(a: string, b: string): number {
  return diceOf(normalizeTitle(a).replace(/ /g, ''), normalizeTitle(b).replace(/ /g, ''));
}

/** The Dice coefficient of two already-normalized strings. */
export function diceOf(x: string, y: string): number {
  if (x === y) return x ? 1 : 0;
  if (x.length < 2 || y.length < 2) return 0;
  const gx = bigrams(x);
  const gy = bigrams(y);
  let both = 0;
  for (const [g, n] of gx) both += Math.min(n, gy.get(g) ?? 0);
  return (2 * both) / (x.length - 1 + (y.length - 1));
}

export function titleScore(a: MeetingNote, b: MeetingNote): number {
  let best = 0;
  for (const x of a.titles) for (const y of b.titles) best = Math.max(best, similarity(x, y));
  return best;
}

const refersTo = (from: MeetingNote, to: MeetingNote): boolean => {
  const targets = [to.basename.toLowerCase(), to.path.replace(/\.md$/i, '').toLowerCase()];
  return from.keptWith.some((k) => targets.includes(k) || targets[1].endsWith(`/${k}`));
};

/** Why `a` and `b` are the same meeting, or null. */
export function matchPair(a: MeetingNote, b: MeetingNote, o: MatchOptions = {}): Candidate | null {
  if (a.part || b.part || refersTo(a, b) || refersTo(b, a)) return null;
  const window = o.timeWindow ?? 20;
  const threshold = o.titleThreshold ?? 0.8;
  const score = titleScore(a, b);
  const minutes = a.start && b.start ? Math.abs(minutesOf(a.start) - minutesOf(b.start)) : undefined;
  const base = { a: a.path, b: b.path, score, date: a.date || b.date, ...(minutes === undefined ? {} : { minutes }) };
  // A recurring series shares one event id across occurrences, so the id only counts on the same date (or when a date is missing).
  if (a.eventId && a.eventId === b.eventId && (!a.date || !b.date || a.date === b.date)) return { ...base, reason: 'event-id' };
  if (!a.date || a.date !== b.date) return null;
  // Two different calendar events: only a near-identical title says they are one meeting.
  const differentEvents = !!a.eventId && !!b.eventId;
  if (!differentEvents && minutes !== undefined && minutes <= window) return { ...base, reason: 'time' };
  if (score >= threshold) return { ...base, reason: 'title' };
  return null;
}

/** Every pair of notes that look like the same meeting, newest date first. */
export function findDuplicates(notes: MeetingNote[], o: MatchOptions = {}): Candidate[] {
  const out: Candidate[] = [];
  const byDate = new Map<string, MeetingNote[]>();
  const byEvent = new Map<string, MeetingNote[]>();
  for (const n of notes) {
    if (n.date) byDate.set(n.date, [...(byDate.get(n.date) ?? []), n]);
    if (n.eventId) byEvent.set(n.eventId, [...(byEvent.get(n.eventId) ?? []), n]);
  }
  const seen = new Set<string>();
  const consider = (group: MeetingNote[]) => {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const [a, b] = group[i].path < group[j].path ? [group[i], group[j]] : [group[j], group[i]];
        const key = `${a.path}\n${b.path}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const c = matchPair(a, b, o);
        if (c) out.push(c);
      }
    }
  };
  for (const g of byEvent.values()) consider(g);
  for (const g of byDate.values()) consider(g);
  const rank: Record<Reason, number> = { 'event-id': 0, time: 1, title: 2 };
  return out.sort((x, y) => y.date.localeCompare(x.date) || rank[x.reason] - rank[y.reason] || x.a.localeCompare(y.a));
}
