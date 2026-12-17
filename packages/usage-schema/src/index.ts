// The files the usage tracker's browser extension writes and the Helenite plugin reads. Both sides import this module, so
// the format has one definition. Everything here is a pure function over plain data.
import { looksSecret } from './learn';
export * from './learn';

/** The folder, inside the vault, the extension writes to. */
export const USAGE_FOLDER = 'Website Usage';
export const CONFIG_FILE = '_config.json';
export const EVENTS_PREFIX = 'events-';

/** What a user did to a post. `open` is a click through to it or a view of its page. */
export const POST_ACTIONS = ['open', 'upvote', 'downvote', 'unvote', 'save', 'unsave', 'comment', 'share', 'hide'] as const;
export type PostAction = (typeof POST_ACTIONS)[number];
export const POST_TYPES = ['text', 'link', 'image', 'video', 'gallery', 'poll', 'crosspost', 'other'] as const;
export type PostType = (typeof POST_TYPES)[number];

/** Active seconds on a site on one day. Written for every site that is not on the never-record list. */
export interface TimeEvent {
  t: 'time';
  /** Epoch ms when the line was written. */
  ts: number;
  /** Local day, YYYY-MM-DD. */
  day: string;
  domain: string;
  secs: number;
}

/** One action on one post. Metadata only: never a post body or comment text. */
export interface PostEvent {
  t: 'post';
  ts: number;
  day: string;
  domain: string;
  /** Path without query or hash. */
  path: string;
  action: PostAction;
  id: string;
  title: string;
  sub?: string;
  author?: string;
  flair?: string;
  ptype?: PostType;
  linkDomain?: string;
  nsfw?: boolean;
  score?: number;
  comments?: number;
}

/** A page view or click on a learned site: the URL pattern and the values of the profile's enabled fields. */
export interface ItemEvent {
  t: 'item';
  ts: number;
  day: string;
  domain: string;
  /** URL pattern, ids turned into :id. */
  path: string;
  /** Field key to short value, e.g. `title`, `click:Like`. */
  fields: Record<string, string>;
}

export type UsageEvent = TimeEvent | PostEvent | ItemEvent;

/** Settings the plugin owns and writes; the extension re-reads them on every flush. */
export interface UsageConfig {
  v: 1;
  paused: boolean;
  /** Sites that also record path and per-post detail. */
  detailSites: string[];
  /** Sites that record nothing, not even a domain. */
  neverSites: string[];
  /** Sites in learning mode (the extension samples them; the plugin scores and reviews). */
  learnSites: string[];
  /** Learning sites the user stopped early: the extension hands over what it has. */
  learnStop: string[];
  updated: number;
}

export const DEFAULT_CONFIG: UsageConfig = { v: 1, paused: false, detailSites: ['reddit.com'], neverSites: [], learnSites: [], learnStop: [], updated: 0 };

const MAX_TEXT = 300;
const text = (v: unknown, max = MAX_TEXT): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const count = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A host name without "www." or a port, lower case; '' when it is not one. */
export function normalizeDomain(input: string): string {
  let host = input.trim().toLowerCase();
  if (!host) return '';
  if (host.includes('://')) {
    try {
      host = new URL(host).hostname;
    } catch {
      return '';
    }
  }
  host = host.replace(/^www\./, '').replace(/:\d+$/, '').replace(/\.$/, '');
  return /^[a-z0-9.-]+$/.test(host) && host.includes('.') ? host : '';
}

/** True when `domain` is `site` or a sub-domain of it. */
export const matchesSite = (domain: string, site: string): boolean => domain === site || domain.endsWith(`.${site}`);

/** A path with its query string and hash removed. */
export function cleanPath(path: string): string {
  const cut = path.split(/[?#]/)[0] || '/';
  return cut.slice(0, 500);
}

/** Local day of a time, YYYY-MM-DD. */
export function dayOf(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const eventsFileName = (day: string): string => `${EVENTS_PREFIX}${day}.jsonl`;

/** The day in an events file name, or null when the name is not one. */
export function dayOfFile(name: string): string | null {
  const m = /^events-(\d{4}-\d{2}-\d{2})\.jsonl$/.exec(name);
  return m ? m[1] : null;
}

/** Reads one JSONL line. Anything malformed or out of shape is dropped (null), and text is trimmed and capped. */
export function parseEvent(line: string): UsageEvent | null {
  let o: any;
  try {
    o = JSON.parse(line);
  } catch {
    return null;
  }
  if (!o || typeof o !== 'object') return null;
  const domain = typeof o.domain === 'string' ? normalizeDomain(o.domain) : '';
  const ts = count(o.ts);
  if (!domain || ts === undefined || typeof o.day !== 'string' || !DAY.test(o.day)) return null;
  if (o.t === 'time') {
    const secs = count(o.secs);
    return secs === undefined ? null : { t: 'time', ts, day: o.day, domain, secs };
  }
  if (o.t === 'item') {
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(o.fields ?? {})) {
      const t = text(v, 120);
      if (t && /^[\w:.-]{1,24}$/.test(k) && !looksSecret(t)) fields[k] = t;
    }
    return Object.keys(fields).length ? { t: 'item', ts, day: o.day, domain, path: cleanPath(typeof o.path === 'string' ? o.path : '/'), fields } : null;
  }
  if (o.t !== 'post' || !(POST_ACTIONS as readonly string[]).includes(o.action)) return null;
  const id = text(o.id, 40);
  const title = text(o.title);
  if (!id || !title) return null;
  const ev: PostEvent = { t: 'post', ts, day: o.day, domain, path: cleanPath(typeof o.path === 'string' ? o.path : '/'), action: o.action, id, title };
  const sub = text(o.sub, 60);
  const author = text(o.author, 60);
  const flair = text(o.flair, 80);
  const linkDomain = typeof o.linkDomain === 'string' ? normalizeDomain(o.linkDomain) : '';
  if (sub) ev.sub = sub;
  if (author) ev.author = author;
  if (flair) ev.flair = flair;
  if ((POST_TYPES as readonly string[]).includes(o.ptype)) ev.ptype = o.ptype;
  if (linkDomain) ev.linkDomain = linkDomain;
  if (o.nsfw === true) ev.nsfw = true;
  const score = typeof o.score === 'number' && Number.isFinite(o.score) ? Math.round(o.score) : undefined;
  const comments = count(o.comments);
  if (score !== undefined) ev.score = score;
  if (comments !== undefined) ev.comments = comments;
  return ev;
}

export const serializeEvent = (e: UsageEvent): string => JSON.stringify(e);

/** Parses a whole file's text, skipping blank and malformed lines. */
export function parseEvents(textContent: string): UsageEvent[] {
  const out: UsageEvent[] = [];
  for (const line of textContent.split('\n')) {
    if (!line.trim()) continue;
    const ev = parseEvent(line);
    if (ev) out.push(ev);
  }
  return out;
}

const sites = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.map((s) => (typeof s === 'string' ? normalizeDomain(s) : '')).filter(Boolean))] : []);

/** Reads `_config.json`; a missing or broken file gives the defaults. */
export function parseConfig(raw: string | null | undefined): UsageConfig {
  if (!raw) return { ...DEFAULT_CONFIG, detailSites: [...DEFAULT_CONFIG.detailSites] };
  try {
    const o = JSON.parse(raw);
    return {
      v: 1,
      paused: o?.paused === true,
      detailSites: Array.isArray(o?.detailSites) ? sites(o.detailSites) : [...DEFAULT_CONFIG.detailSites],
      neverSites: sites(o?.neverSites),
      learnSites: sites(o?.learnSites),
      learnStop: sites(o?.learnStop),
      updated: count(o?.updated) ?? 0,
    };
  } catch {
    return { ...DEFAULT_CONFIG, detailSites: [...DEFAULT_CONFIG.detailSites] };
  }
}

export const serializeConfig = (c: UsageConfig): string => JSON.stringify(c, null, 2);

/** What a site may record under a config. `none`: nothing; `time`: domain and active time; `detail`: also path and posts. */
export function recordingLevel(config: UsageConfig, domain: string): 'none' | 'time' | 'detail' {
  if (config.paused) return 'none';
  const d = normalizeDomain(domain);
  if (!d || config.neverSites.some((s) => matchesSite(d, s))) return 'none';
  return config.detailSites.some((s) => matchesSite(d, s)) ? 'detail' : 'time';
}
