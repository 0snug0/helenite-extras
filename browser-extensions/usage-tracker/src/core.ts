// The extension's pure logic: what may be recorded, how active time is credited, and how queued events become file lines.
import { eventsFileName, normalizeDomain, recordingLevel, serializeEvent, type PostEvent, type TimeEvent, type UsageConfig, type UsageEvent } from '@helenite/usage-schema';

/** A tab span longer than this since the last check is not credited: the browser was probably asleep. */
export const MAX_GAP_SECS = 90;

export interface Span {
  domain: string;
  /** Epoch ms of the last check. */
  ts: number;
}

/** Seconds to credit for a span that ran until `now`. */
export function creditSecs(span: Span | null, now: number): number {
  if (!span) return 0;
  const secs = Math.round((now - span.ts) / 1000);
  return secs > 0 && secs <= MAX_GAP_SECS ? secs : 0;
}

/** The domain of a tab URL when it is a web page, else ''. */
export function domainOfUrl(url: string | undefined): string {
  if (!url || !/^https?:/.test(url)) return '';
  try {
    return normalizeDomain(new URL(url).hostname);
  } catch {
    return '';
  }
}

/** Active seconds per "day|domain". */
export type TimeAcc = Record<string, number>;

export function addTime(acc: TimeAcc, day: string, domain: string, secs: number): TimeAcc {
  if (secs <= 0) return acc;
  const key = `${day}|${domain}`;
  return { ...acc, [key]: (acc[key] ?? 0) + secs };
}

/** What the config lets through: time for every allowed site, posts only for detail sites. Never anything when paused. */
export function allowedTime(config: UsageConfig, acc: TimeAcc): TimeAcc {
  const out: TimeAcc = {};
  for (const [key, secs] of Object.entries(acc)) if (recordingLevel(config, key.split('|')[1]) !== 'none') out[key] = secs;
  return out;
}

export const allowedPost = (config: UsageConfig, e: { domain: string }): boolean => recordingLevel(config, e.domain) === 'detail';

/** Turns the accumulated time and queued posts into JSONL text per day file, ready to append. */
export function toFileChunks(acc: TimeAcc, posts: PostEvent[], now: number): Map<string, string> {
  const events: UsageEvent[] = [...posts];
  for (const [key, secs] of Object.entries(acc)) {
    const [day, domain] = key.split('|');
    const ev: TimeEvent = { t: 'time', ts: now, day, domain, secs };
    events.push(ev);
  }
  const chunks = new Map<string, string>();
  for (const e of events) {
    const name = eventsFileName(e.day);
    chunks.set(name, (chunks.get(name) ?? '') + serializeEvent(e) + '\n');
  }
  return chunks;
}

/** The same post opened again within this window is one open (a feed click and the page load that follows it). */
export const OPEN_DEDUPE_MS = 5 * 60_000;
export function isRepeatOpen(recent: Record<string, number>, id: string, now: number): boolean {
  return now - (recent[id] ?? 0) < OPEN_DEDUPE_MS;
}
