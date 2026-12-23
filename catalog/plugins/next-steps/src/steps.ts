// Picks the steps finished tickets left for the user. Pure: the ticks are keys, the tickets are never changed.

export interface StepTicket {
  id: string;
  title: string;
  status: string;
  closed?: string;
  updated?: string;
  created?: string;
  /** What the queue says the user does next; absent when there is nothing. */
  next?: string;
}

export interface Step {
  /** The ticket and when it was closed: a ticket closed again is a new step. */
  key: string;
  id: string;
  title: string;
  text: string;
  closedAt: number;
}

export interface Day {
  label: string;
  steps: Step[];
}

/** How far back the first look goes. */
export const FIRST_LOOK_DAYS = 14;

export const firstSince = (now: number): number => now - FIRST_LOOK_DAYS * 86_400_000;

const CLOSED = new Set(['done', 'dropped']);
// The queue keeps no step for a bare "Nothing for you to do", but keeps one with a sentence after it.
const NOTHING = /^nothing( else| more)?( for you)?( to do)?( here)?( *([.;,:!(—–-]|$))/i;
/** "now" or "yet" with nothing after it. With more after it, that names a step for later, so it stays. */
const NOT_YET = /^nothing( else| more)?( for you)?( to do)? (now|yet)[.!]?$/i;

/** The closed tickets with a step, closed at `since` or later, newest first. */
export function stepsOf(tickets: readonly StepTicket[], since: number): Step[] {
  const out: Step[] = [];
  for (const t of tickets) {
    if (!t || !CLOSED.has(t.status) || typeof t.next !== 'string') continue;
    const text = t.next.trim();
    if (!text || NOTHING.test(text) || NOT_YET.test(text)) continue;
    const stamp = t.closed || t.updated || t.created || '';
    const closedAt = Date.parse(stamp);
    if (!(closedAt >= since)) continue;
    out.push({ key: `${t.id}@${stamp}`, id: t.id, title: t.title, text, closedAt });
  }
  return out.sort((a, b) => b.closedAt - a.closedAt || a.id.localeCompare(b.id));
}

export function split(steps: readonly Step[], ticked: ReadonlySet<string>): { todo: Step[]; done: Step[] } {
  return { todo: steps.filter((s) => !ticked.has(s.key)), done: steps.filter((s) => ticked.has(s.key)) };
}

const startOfDay = (at: number): number => new Date(at).setHours(0, 0, 0, 0);

export function dayLabel(at: number, now: number): string {
  // Rounded: a day next to a clock change is not exactly 24 hours.
  const back = Math.round((startOfDay(now) - startOfDay(at)) / 86_400_000);
  if (back === 0) return 'Today';
  if (back === 1) return 'Yesterday';
  const year = new Date(at).getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' as const };
  return new Date(at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...year });
}

/** Steps already newest first, grouped by the local day they were closed. */
export function byDay(steps: readonly Step[], now: number): Day[] {
  const days: Day[] = [];
  for (const s of steps) {
    const label = dayLabel(s.closedAt, now);
    const last = days[days.length - 1];
    if (last?.label === label) last.steps.push(s);
    else days.push({ label, steps: [s] });
  }
  return days;
}
