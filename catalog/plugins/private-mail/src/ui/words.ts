// How a message reads in a row: its sender, its line and its time. Pure.
import type { Message } from '../store/types';

const DAY = 86_400_000;

/** Midnight at the start of the day `days` from `at`. */
export function startOfDay(at: number, days = 0): number {
  const d = new Date(at);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}

export const clock = (at: number): string => new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** The time of a message from today or yesterday, else its day. */
export function shortTime(at: number, now: number): string {
  if (at >= startOfDay(now, -1)) return clock(at);
  const d = new Date(at);
  if (at > now - 6 * DAY) return d.toLocaleDateString(undefined, { weekday: 'short' });
  const year = d.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year });
}

/** A time to come, or a past one, in a sentence: "18:00", "Saturday 9:00", "12 March 9:00". */
export function dayAndTime(at: number, now: number): string {
  if (startOfDay(at) === startOfDay(now)) return clock(at);
  const near = Math.abs(startOfDay(at) - startOfDay(now)) < 6.5 * DAY;
  const day = new Date(at).toLocaleDateString(undefined, near ? { weekday: 'long' } : { day: 'numeric', month: 'long' });
  return `${day} ${clock(at)}`;
}

export const senderName = (m: Message): string => m.from[0]?.name.trim() || m.from[0]?.address || m.envelopeFrom || 'Unknown sender';

export const subjectOf = (m: Message): string => m.subject || '(no subject)';

/** The second line of a row: the subject, or the first line of the text when it only repeats the subject and goes on. */
export function lineOf(m: Message): string {
  const first = m.text.trimStart().split('\n', 1)[0]!.trim();
  if (!m.subject) return first || '(no subject)';
  return first.startsWith(m.subject) ? first : m.subject;
}

/** `shop.lugo` of `shop.lugo@helenite.app`. */
export const mailboxOf = (address: string): string => address.split('@', 1)[0]!;

/** Text from a stranger or a model as one short line, without control characters or marks that turn text around. */
export const oneLine = (v: unknown, most: number): string => (typeof v === 'string' ? v.replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ').trim().slice(0, most).replace(/[\ud800-\udbff]$/, '') : '');
