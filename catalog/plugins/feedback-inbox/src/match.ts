// Which tickets already cover a report. Pure: nothing is written.
import type { Report, State } from './report';

export interface MatchTicket {
  id: string;
  status: string;
  closed?: string;
  created?: string;
  resumeAt?: string;
  /** The description, without the log. */
  body?: string;
  log?: readonly string[];
}

export type Tone = 'default' | 'accent' | 'success' | 'warning';

export interface Match {
  ticket: string;
  /** Empty when the queue does not hold the ticket. */
  lane: string;
  tone: Tone;
  /** False when only the ticket's log names the report. */
  covered: boolean;
}

/** The lane in the words the work queue's board uses, as the Linked from pane names them. */
export function lane(t: Pick<MatchTicket, 'status' | 'resumeAt'>): { lane: string; tone: Tone } {
  switch (t.status) {
    case 'backlog': return { lane: 'Backlog', tone: 'default' };
    case 'ready': case 'preparing': case 'eng-ready': return { lane: 'Up next', tone: 'default' };
    case 'doing': case 'testing': return { lane: 'Working', tone: 'accent' };
    case 'review': return t.resumeAt ? { lane: 'Working', tone: 'accent' } : { lane: 'Needs you', tone: 'warning' };
    case 'done': return { lane: 'Done', tone: 'success' };
    case 'dropped': return { lane: 'Dropped', tone: 'default' };
    default: return { lane: t.status, tone: 'default' };
  }
}

const STAMPED = /^\d{8}-\d{6}[\w-]*$/;
const STAMPS = /(?<![\w-])\d{8}-\d{6}[\w-]*/g;
const stamp = (id: string) => (STAMPED.test(id) ? id.slice(0, 15) : '');
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The words that name each report, each pointing at its report ids. */
function names(reports: readonly Report[]): { words: Map<string, string>; others: [RegExp, string][] } {
  const seconds = new Map<string, number>();
  for (const r of reports) if (stamp(r.id)) seconds.set(stamp(r.id), (seconds.get(stamp(r.id)) ?? 0) + 1);
  const words = new Map<string, string>();
  const others: [RegExp, string][] = [];
  for (const r of reports) {
    // A name typed by hand may be an ordinary word, so it only counts with its `.md`.
    if (!stamp(r.id)) others.push([new RegExp(`(?<![\\w-])${escape(r.id)}\\.md(?![\\w-])`), r.id]);
    else {
      words.set(r.id, r.id);
      // Two reports from one second: the time alone does not say which.
      if (seconds.get(stamp(r.id)) === 1) words.set(stamp(r.id), r.id);
    }
  }
  return { words, others };
}

function named(text: string, { words, others }: ReturnType<typeof names>): Set<string> {
  const found = new Set<string>();
  for (const [word] of text.matchAll(STAMPS)) {
    const id = words.get(word);
    if (id) found.add(id);
  }
  for (const [pattern, id] of others) if (pattern.test(text)) found.add(id);
  return found;
}

const isOpen = (t: MatchTicket) => t.status !== 'done' && t.status !== 'dropped';

/** The open ticket wins (the newest of several), else the one closed last. */
function better(a: MatchTicket, b: MatchTicket): boolean {
  if (isOpen(a) !== isOpen(b)) return isOpen(a);
  const key = isOpen(a) ? 'created' : 'closed';
  return (a[key] ?? '') > (b[key] ?? '');
}

/**
 * By report id: the ticket a ticketed report names, and for a new report the ticket that names it, in its description
 * (covered) before only its log. A dismissed report, an unreadable one and one moved back to New are left alone.
 */
export function matchReports(reports: readonly Report[], tickets: readonly MatchTicket[]): Map<string, Match> {
  const out = new Map<string, Match>();
  const byId = new Map(tickets.map((t) => [t.id, t]));
  for (const r of reports) {
    const t = r.state === 'ticketed' ? byId.get(r.ticket) : undefined;
    if (t) out.set(r.id, { ticket: t.id, ...lane(t), covered: true });
  }
  const wanted = reports.filter((r) => r.state === 'new' && r.matching && !r.problem);
  if (!wanted.length) return out;
  // Every report's name takes part in deciding what a time alone means, matched or not.
  const all = names(reports);
  const open = new Set(wanted.map((r) => r.id));
  const described = new Map<string, MatchTicket>();
  const logged = new Map<string, MatchTicket>();
  const keep = (into: Map<string, MatchTicket>, text: string, t: MatchTicket) => {
    for (const id of named(text, all)) {
      const had = into.get(id);
      if (open.has(id) && (!had || better(t, had))) into.set(id, t);
    }
  };
  for (const t of tickets) {
    if (t.body) keep(described, t.body, t);
    if (t.log?.length) keep(logged, t.log.join('\n'), t);
  }
  for (const id of open) {
    const t = described.get(id) ?? logged.get(id);
    if (t) out.set(id, { ticket: t.id, ...lane(t), covered: described.has(id) });
  }
  return out;
}

/** The list a report shows under. Its file is not changed by this. */
export const shownState = (r: Report, m: Match | undefined): State => (r.state === 'new' && m?.covered ? 'ticketed' : r.state);
