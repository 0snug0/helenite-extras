// What each ticket cost: the model calls of the Usage ledger, matched to tickets by the sessions that worked them.
// Pure: the plugin reads the two, the view draws the result.

/** The part of a queue ticket the matching reads. */
export interface CostTicket {
  id: string;
  title: string;
  created: string;
  harness?: string;
  session?: string;
  prepSession?: string;
  log: readonly string[];
}

/** The part of a Usage ledger event the matching reads. */
export interface CostCall {
  ts: number;
  model: string;
  /** null when the model has no known price. */
  costUsd: number | null;
  origin?: string;
  sessionId?: string;
}

export interface ModelCost {
  model: string;
  calls: number;
  costUsd: number;
  /** Whether any of its calls has a known price. */
  priced: boolean;
}

export interface TicketCost {
  id: string;
  title: string;
  /** null when no call of it has a known price. */
  costUsd: number | null;
  /** The model it ran on: the one its own sessions spent most on. Empty when no call was found. */
  model: string;
  /** Every model it used, subagents included, the most expensive first. */
  models: ModelCost[];
  /** The harness the ticket was given to, when it is not Claude Code. */
  harness?: string;
  /** When it was last worked on (epoch ms). */
  last: number;
}

interface Start {
  ticket: string;
  at: number;
}

const STARTED = /^(\S+) (?:\[[^\]]*\] )?Started a (?:design )?session\b.*?\(session ([^)\s]+)\)/;

/** The sessions that designed or worked a ticket, each with when it started on it (epoch ms). */
export function sessionStarts(t: CostTicket): { session: string; at: number }[] {
  const out: { session: string; at: number }[] = [];
  for (const line of t.log) {
    const m = STARTED.exec(line);
    if (m) out.push({ session: m[2]!, at: Date.parse(m[1]!) || 0 });
  }
  // A log that lost its line, or never had one: the session is known, but only the ticket's own age says when.
  for (const session of [t.prepSession, t.session]) {
    if (session && !out.some((s) => s.session === session)) out.push({ session, at: Date.parse(t.created) || 0 });
  }
  return out;
}

/** Who a session was working for: its tickets by start, the earliest first. */
function owners(tickets: readonly CostTicket[]): { bySession: Map<string, Start[]>; lastStart: Map<string, number> } {
  const bySession = new Map<string, Start[]>();
  const lastStart = new Map<string, number>();
  for (const t of tickets) {
    for (const { session, at } of sessionStarts(t)) {
      const starts = bySession.get(session);
      if (starts) starts.push({ ticket: t.id, at });
      else bySession.set(session, [{ ticket: t.id, at }]);
      lastStart.set(t.id, Math.max(lastStart.get(t.id) ?? 0, at));
    }
  }
  for (const starts of bySession.values()) starts.sort((a, b) => a.at - b.at);
  return { bySession, lastStart };
}

/** The one ticket a call belongs to: the last its session had started by then. A call from before the first start (the
 *  session opens just before the queue writes the line) goes to the first. */
function ownerAt(starts: readonly Start[], ts: number): string {
  let i = starts.length - 1;
  while (i > 0 && starts[i]!.at > ts) i--;
  return starts[i]!.ticket;
}

interface Sum {
  models: Map<string, ModelCost & { own: number; ownCalls: number }>;
  last: number;
}

/** Every ticket a session has worked, with its cost: the most expensive first, those with no known cost last. */
export function ticketCosts(tickets: readonly CostTicket[], calls: readonly CostCall[]): TicketCost[] {
  const { bySession, lastStart } = owners(tickets);
  const sums = new Map<string, Sum>();
  for (const c of calls) {
    const starts = c.sessionId ? bySession.get(c.sessionId) : undefined;
    if (!starts) continue;
    const id = starts.length === 1 ? starts[0]!.ticket : ownerAt(starts, c.ts);
    let sum = sums.get(id);
    if (!sum) sums.set(id, (sum = { models: new Map(), last: 0 }));
    let m = sum.models.get(c.model);
    if (!m) sum.models.set(c.model, (m = { model: c.model, calls: 0, costUsd: 0, priced: false, own: 0, ownCalls: 0 }));
    const cost = c.costUsd ?? 0;
    m.calls++;
    m.costUsd += cost;
    if (c.origin !== 'subagent') {
      m.own += cost;
      m.ownCalls++;
    }
    if (c.costUsd !== null) m.priced = true;
    if (c.ts > sum.last) sum.last = c.ts;
  }
  const out: TicketCost[] = [];
  for (const t of tickets) {
    const started = lastStart.get(t.id);
    if (started === undefined) continue;
    const sum = sums.get(t.id);
    const models = [...(sum?.models.values() ?? [])];
    const main = models.reduce<(typeof models)[number] | undefined>(
      (a, b) => (!a || b.own > a.own || (b.own === a.own && b.ownCalls > a.ownCalls) ? b : a), undefined);
    const costUsd = models.some((m) => m.priced) ? models.reduce((n, m) => n + m.costUsd, 0) : null;
    out.push({
      id: t.id,
      title: t.title,
      costUsd,
      model: main?.model ?? '',
      models: models.map(({ model, calls: n, costUsd: usd, priced }) => ({ model, calls: n, costUsd: usd, priced })).sort((a, b) => b.costUsd - a.costUsd),
      ...(t.harness ? { harness: t.harness } : {}),
      last: Math.max(sum?.last ?? 0, started),
    });
  }
  return out.sort((a, b) => (b.costUsd ?? -1) - (a.costUsd ?? -1) || b.last - a.last);
}
