// What is kept, what counts as yours, and how the rows are grouped. Pure.
import { plain } from './lines';

const MINUTE = 60_000;
/** Your typing is one change until you stop for this long. */
export const PAUSE = 5 * MINUTE;
export const KEPT = 30 * 24 * 60 * MINUTE;
export const MAX_SIZE = 1024 * 1024;

export type By = 'you' | 'outside' | 'back';
export type Skipped = 'session' | 'large';

/** Helenite writes a session's note all day, so its changes are not kept. Read from the text: the cache may be behind it. */
export function isSession(text: string): boolean {
  const props = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text)?.[1];
  return !!props && /^helenite:[ \t]*(["']?)session\1[ \t]*\r?$/m.test(props);
}

export function skipped(text: string): Skipped | null {
  if (Buffer.byteLength(text, 'utf8') > MAX_SIZE) return 'large';
  return isSession(text) ? 'session' : null;
}

const BOX = /^(\s*(?:[-*+]|\d+[.)])\s+\[)(.)(\])/;

/** True when all that differs is one box, ticked or cleared. */
export function isTick(before: string, after: string): boolean {
  const a = plain(before).split('\n');
  const b = plain(after).split('\n');
  if (a.length !== b.length) return false;
  const changed = a.flatMap((line, i) => (line === b[i] ? [] : [i]));
  if (changed.length !== 1) return false;
  const i = changed[0]!;
  return BOX.test(a[i]!) && BOX.test(b[i]!) && a[i]!.replace(BOX, '$1$3') === b[i]!.replace(BOX, '$1$3');
}

const dayStart = (time: number): number => new Date(time).setHours(0, 0, 0, 0);

export function dayName(time: number, now: number): string {
  const day = dayStart(time);
  if (day === dayStart(now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (day === dayStart(yesterday.getTime())) return 'Yesterday';
  const year = new Date(time).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric';
  return new Date(time).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year });
}

export const clock = (time: number): string => new Date(time).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

/** Newest first, under the day each was made. */
export function byDay<T extends { at: number }>(changes: readonly T[], now: number): { day: string; changes: T[] }[] {
  const out: { start: number; day: string; changes: T[] }[] = [];
  for (const c of [...changes].reverse()) {
    const start = dayStart(c.at);
    const last = out.at(-1);
    if (last?.start === start) last.changes.push(c);
    else out.push({ start, day: dayName(c.at, now), changes: [c] });
  }
  return out;
}
