// Which group a worktree is in, and the words for it. Pure: what was read from the disk, the queue and the open sessions
// comes in, so a ticket that changes moves its row without looking at the folder again.
import type { Worktree } from './git';

export interface Reason {
  /** A few words, on the row's badge. */
  text: string;
  /** The whole reason, on hover. */
  detail: string;
  tone: 'default' | 'warning' | 'success';
}

/** What was found in and around one worktree. */
export interface Facts {
  w: Worktree;
  /** The folder's name. */
  name: string;
  used: Reason | null;
  /** What removing it would lose, or a check that failed. */
  loss: Reason | null;
  /** When it was last committed in or switched, or null. */
  active: number | null;
}

export interface Ticket {
  id: string;
  title: string;
  status: string;
  session?: string;
  prepSession?: string;
  log?: readonly string[];
}
export type Tickets = ReadonlyMap<string, readonly Ticket[]>;

export type Group = 'go' | 'look' | 'use';
export const GROUPS: { id: Group; title: string }[] = [
  { id: 'go', title: 'Can go' },
  { id: 'look', title: 'Look first' },
  { id: 'use', title: 'In use' },
];

export interface Row {
  facts: Facts;
  group: Group;
  reason: Reason | null;
  title: string;
  ticket?: Ticket;
  /** "GARDEN-31 · Done · 6 days ago" */
  sub: string;
}

const STATUS: Record<string, string> = {
  backlog: 'Backlog', ready: 'Ready', preparing: 'Preparing', 'eng-ready': 'Engineering Ready', doing: 'Working',
  testing: 'Testing', review: 'Needs you', done: 'Done', dropped: 'Dropped',
};
export const isClosed = (t: Ticket) => t.status === 'done' || t.status === 'dropped';

/** The ticket id a folder's name starts with, in lower case, or null. */
export const ticketId = (name: string): string | null => /^([a-z][a-z0-9]*-\d+)-/.exec(name.toLowerCase())?.[1] ?? null;

/** The tickets a folder's name may mean, the one that counts first: two projects can each have a ticket with the same id, and the open one counts. */
export function ticketsOf(name: string, tickets: Tickets | null): readonly Ticket[] {
  const id = ticketId(name);
  const found = (id && tickets?.get(id)) || [];
  return [...found].sort((a, b) => Number(isClosed(a)) - Number(isClosed(b)));
}

const SESSION = /\bsession ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/gi;
/** Every session the ticket names. */
function sessionsOf(t: Ticket): string[] {
  const logged = (t.log ?? []).flatMap((l) => [...l.matchAll(SESSION)].map((m) => m[1]!));
  return [...logged, t.session, t.prepSession].filter((x): x is string => !!x);
}

/** `tickets` and `sessions` are null when they cannot be told. */
export function sortOne(facts: Facts, tickets: Tickets | null, sessions: ReadonlySet<string> | null, now: number): Row {
  const id = ticketId(facts.name);
  const found = ticketsOf(facts.name, tickets);
  const ticket = found[0];
  const row = (group: Group, reasons: Reason[]): Row => {
    const when = group === 'use' ? 'now' : facts.active === null ? '' : ago(facts.active, now);
    const what = ticket ? [ticket.id, STATUS[ticket.status] ?? ticket.status] : [id ? id.toUpperCase() : 'No ticket'];
    const reason = reasons[0] ? { ...reasons[0], detail: reasons.map((r) => r.detail).join('. ') } : null;
    return { facts, group, reason, title: ticket?.title || facts.name, ...(ticket ? { ticket } : {}), sub: [...what, when].filter(Boolean).join(' · ') };
  };

  if (facts.used) return row('use', [facts.used]);
  if (found.some((t) => sessionsOf(t).some((s) => sessions?.has(s)))) return row('use', [{ text: 'Session is open', detail: 'A session of its ticket is open', tone: 'success' }]);

  const reasons: Reason[] = facts.loss ? [facts.loss] : [];
  if (ticket && !isClosed(ticket)) reasons.push({ text: 'Ticket is open', detail: `Its ticket, ${ticket.id}, is not finished`, tone: 'default' });
  else if (id && !ticket) reasons.push({ text: 'Ticket not found', detail: tickets ? `The work queue has no ticket ${id.toUpperCase()}` : `The Work queue plugin is off, so ${id.toUpperCase()} cannot be looked up`, tone: 'default' });
  else if (ticket && !sessions) reasons.push({ text: 'Check failed', detail: 'Cannot tell yet whether a session of its ticket is open', tone: 'warning' });
  return row(reasons.length ? 'look' : 'go', reasons);
}

const DAY = 86_400_000;
const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
export function ago(then: number, now: number): string {
  const days = Math.round((midnight(now) - midnight(then)) / DAY);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 61) return `${Math.floor(days / 7)} weeks ago`;
  return days < 730 ? `${Math.floor(days / 30.44)} months ago` : `${Math.floor(days / 365.25)} years ago`;
}

/** As the Finder counts: 1 GB is 1,000 MB. */
export function sizeText(bytes: number): string {
  if (bytes >= 99.95e9) return `${Math.round(bytes / 1e9)} GB`;
  if (bytes >= 999.5e6) return `${(bytes / 1e9).toFixed(1)} GB`;
  return bytes >= 1e6 ? `${Math.round(bytes / 1e6)} MB` : '< 1 MB';
}
