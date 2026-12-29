// Replay: what the map looked like at the end of a day.
import type { Dot, QueueTicket } from './graph';

const CLOSED = ['done', 'dropped'];

/** The end of each local day from the first dot's to today's, in ms. The last one stands for now. */
export function daysOf(dots: readonly Dot[], now: number): number[] {
  const first = dots.reduce((min, d) => (d.at > 0 ? Math.min(min, d.at) : min), now);
  const day = new Date(first);
  const out: number[] = [];
  // By the calendar, not by adding 24 hours: a day of a clock change is longer or shorter.
  for (let n = 1; ; n++) {
    const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + n).getTime();
    out.push(end);
    if (end > now) return out;
  }
}

/** A ticket's status at a time. A ticket from before moves were kept is open until the day it closed. */
export function statusAt(t: QueueTicket, at: number): string {
  if (CLOSED.includes(t.status) && Date.parse(t.closed ?? '') < at) return t.status;
  let status = 'backlog';
  for (const m of t.moves ?? []) {
    if (Date.parse(m.at) >= at) break;
    status = m.to;
  }
  return status;
}

/** How long a day of the replay stays, in ms: a long project plays faster, to end in about 15 seconds. */
export const stepMs = (days: number): number => Math.max(30, Math.min(220, 15000 / Math.max(1, days)));
