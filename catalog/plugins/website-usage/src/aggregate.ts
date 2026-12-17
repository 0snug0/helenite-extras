// Turns the extension's events into what the views show. Pure functions: no vault, no DOM.
import { matchesSite, type PostEvent, type UsageEvent } from '@helenite/usage-schema';

export type RangeKey = 'today' | '7d' | '30d' | 'quarter' | 'year' | 'all';
export const RANGE_DAYS: Record<RangeKey, number> = { today: 1, '7d': 7, '30d': 30, quarter: 91, year: 365, all: 0 };

/** A site used on at least this many of the last 7 days is Daily. */
export const DAILY_DAYS = 5;

const p2 = (n: number) => String(n).padStart(2, '0');
export const dayString = (d: Date): string => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
/** The day `n` days before `today` (YYYY-MM-DD). */
export function daysBefore(today: string, n: number): string {
  const [y, m, d] = today.split('-').map(Number);
  return dayString(new Date(y, m - 1, d - n));
}
/** The first day a range covers, or '' for all time. */
export const rangeStart = (range: RangeKey, today: string): string => (RANGE_DAYS[range] ? daysBefore(today, RANGE_DAYS[range] - 1) : '');

export interface SiteSummary {
  domain: string;
  activeSecs: number;
  daysUsed: number;
  posts: number;
  daily: boolean;
}

/** Sites with time in the range, Daily ones first, then by active time. Daily looks at the last 7 days whatever the range. */
export function summarizeSites(events: UsageEvent[], range: RangeKey, today: string): SiteSummary[] {
  const from = rangeStart(range, today);
  const weekFrom = daysBefore(today, 6);
  const by = new Map<string, { secs: number; days: Set<string>; week: Set<string>; posts: Set<string> }>();
  const get = (d: string) => {
    let s = by.get(d);
    if (!s) by.set(d, (s = { secs: 0, days: new Set(), week: new Set(), posts: new Set() }));
    return s;
  };
  for (const e of events) {
    const s = get(e.domain);
    if (e.day >= weekFrom && e.day <= today) s.week.add(e.day);
    if (e.day < from || e.day > today) continue;
    s.days.add(e.day);
    if (e.t === 'time') s.secs += e.secs;
    else s.posts.add(e.t === 'post' ? e.id : `i${e.ts}${e.path}`);
  }
  return [...by.entries()]
    .filter(([, s]) => s.days.size > 0)
    .map(([domain, s]) => ({ domain, activeSecs: s.secs, daysUsed: s.days.size, posts: s.posts.size, daily: s.week.size >= DAILY_DAYS }))
    .sort((a, b) => Number(b.daily) - Number(a.daily) || b.activeSecs - a.activeSecs || a.domain.localeCompare(b.domain));
}

export type ActionFilter = 'all' | 'open' | 'liked' | 'disliked' | 'saved';
export interface Filters {
  range: RangeKey;
  sub: string;
  action: ActionFilter;
}
export const DEFAULT_FILTERS: Filters = { range: '30d', sub: '', action: 'all' };

export const isPost = (e: UsageEvent): e is PostEvent => e.t === 'post';

/** The last vote or save the user left on each post decides if it is liked, disliked or saved today. */
export function postStates(posts: PostEvent[]): Map<string, { vote: 'up' | 'down' | null; saved: boolean }> {
  const states = new Map<string, { vote: 'up' | 'down' | null; saved: boolean }>();
  for (const e of [...posts].sort((a, b) => a.ts - b.ts)) {
    const s = states.get(e.id) ?? { vote: null, saved: false };
    if (e.action === 'upvote') s.vote = 'up';
    else if (e.action === 'downvote') s.vote = 'down';
    else if (e.action === 'unvote') s.vote = null;
    else if (e.action === 'save') s.saved = true;
    else if (e.action === 'unsave') s.saved = false;
    states.set(e.id, s);
  }
  return states;
}

/** Post events for one site (and its sub-domains) inside a range, narrowed by the filters. Newest first. */
export function filterPosts(events: UsageEvent[], domain: string | null, f: Filters, today: string): PostEvent[] {
  const from = rangeStart(f.range, today);
  const all = events.filter(isPost).filter((e) => (!domain || matchesSite(e.domain, domain)) && e.day <= today);
  // States come from the whole history: a post voted last month and still liked is liked now.
  const states = postStates(all);
  const keep = all.filter((e) => {
    if (e.day < from) return false;
    if (f.sub && e.sub !== f.sub) return false;
    const st = states.get(e.id);
    if (f.action === 'open') return e.action === 'open';
    if (f.action === 'liked') return st?.vote === 'up' && e.action === 'upvote';
    if (f.action === 'disliked') return st?.vote === 'down' && e.action === 'downvote';
    if (f.action === 'saved') return st?.saved === true && e.action === 'save';
    return true;
  });
  return keep.sort((a, b) => b.ts - a.ts);
}

export interface Insights {
  opened: number;
  liked: number;
  disliked: number;
  saved: number;
  /** One entry per month in the range, oldest first: [YYYY-MM, likes made that month]. */
  likedPerMonth: [string, number][];
  topSubs: [string, number][];
  topDomains: [string, number][];
}

const monthsBetween = (from: string, to: string): string[] => {
  const out: string[] = [];
  let [y, m] = from.slice(0, 7).split('-').map(Number);
  const [ty, tm] = to.slice(0, 7).split('-').map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${p2(m)}`);
    if (++m > 12) (m = 1), y++;
  }
  return out;
};

/** Counts over distinct posts: a post opened ten times is opened once. */
export function insights(events: UsageEvent[], domain: string | null, f: Filters, today: string): Insights {
  const posts = filterPosts(events, domain, { ...f, action: 'all' }, today);
  const states = postStates(filterPosts(events, domain, { ...f, range: 'all', action: 'all' }, today));
  const opened = new Set<string>();
  const liked = new Set<string>();
  const disliked = new Set<string>();
  const saved = new Set<string>();
  const perMonth = new Map<string, Set<string>>();
  const subs = new Map<string, Set<string>>();
  const doms = new Map<string, Set<string>>();
  const add = (m: Map<string, Set<string>>, k: string | undefined, id: string) => {
    if (!k) return;
    (m.get(k) ?? m.set(k, new Set()).get(k)!).add(id);
  };
  for (const e of posts) {
    const st = states.get(e.id);
    if (e.action === 'open') opened.add(e.id);
    if (e.action === 'upvote' && st?.vote === 'up') (liked.add(e.id), add(perMonth, e.day.slice(0, 7), e.id));
    if (e.action === 'downvote' && st?.vote === 'down') disliked.add(e.id);
    if (e.action === 'save' && st?.saved) saved.add(e.id);
    add(subs, e.sub, e.id);
    add(doms, e.linkDomain, e.id);
  }
  const rank = (m: Map<string, Set<string>>): [string, number][] =>
    [...m.entries()].map(([k, v]) => [k, v.size] as [string, number]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
  const from = rangeStart(f.range, today) || [...perMonth.keys()].sort()[0] || today;
  const months = monthsBetween(from, today).slice(-12);
  return {
    opened: opened.size,
    liked: liked.size,
    disliked: disliked.size,
    saved: saved.size,
    likedPerMonth: months.map((m) => [m, perMonth.get(m)?.size ?? 0]),
    topSubs: rank(subs),
    topDomains: rank(doms),
  };
}

/** Subreddits seen in the events, most used first. */
export function subsOf(events: UsageEvent[], domain: string | null): string[] {
  const n = new Map<string, number>();
  for (const e of events) if (isPost(e) && e.sub && (!domain || matchesSite(e.domain, domain))) n.set(e.sub, (n.get(e.sub) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
}

export function formatDuration(secs: number): string {
  if (secs < 60) return `${Math.round(secs)}s`;
  const m = Math.floor(secs / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
}

