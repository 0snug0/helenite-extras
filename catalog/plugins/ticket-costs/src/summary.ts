// The figures the view shows: a period's tickets, their totals per model, and how amounts and models are written.
import type { TicketCost } from './costs';

export type Period = '7' | '30' | 'all';
export const PERIODS: readonly { value: Period; text: string }[] = [
  { value: '7', text: 'Last 7 days' },
  { value: '30', text: 'Last 30 days' },
  { value: 'all', text: 'All' },
];
export const isPeriod = (v: unknown): v is Period => PERIODS.some((p) => p.value === v);

const DAY = 86_400_000;
export const DASH = '–';

/** The tickets last worked on in the period, each with its whole cost. */
export function inPeriod(costs: readonly TicketCost[], period: Period, now: number): TicketCost[] {
  return period === 'all' ? [...costs] : costs.filter((c) => c.last >= now - Number(period) * DAY);
}

/** The middle value, so one huge ticket does not skew it. null for none. */
export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export interface Totals {
  tickets: number;
  /** Tickets with no known cost: they count in `tickets` only. */
  unknown: number;
  total: number | null;
  typical: number | null;
}

export function totals(costs: readonly TicketCost[]): Totals {
  const known = costs.flatMap((c) => (c.costUsd === null ? [] : [c.costUsd]));
  return {
    tickets: costs.length,
    unknown: costs.length - known.length,
    total: known.length ? known.reduce((a, b) => a + b, 0) : null,
    typical: median(known),
  };
}

export interface ModelRow extends Totals {
  name: string;
  /** The exact models behind the name. */
  models: string[];
}

/** The tickets grouped by the model they ran on, the most expensive model first. One with no model is left out. */
export function byModel(costs: readonly TicketCost[]): ModelRow[] {
  const groups = new Map<string, TicketCost[]>();
  for (const c of costs) {
    if (!c.model) continue;
    const name = modelName(c.model);
    const group = groups.get(name);
    if (group) group.push(c);
    else groups.set(name, [c]);
  }
  return [...groups]
    .map(([name, list]) => ({ name, models: [...new Set(list.map((c) => c.model))].sort(), ...totals(list) }))
    .sort((a, b) => (b.total ?? -1) - (a.total ?? -1) || b.tickets - a.tickets);
}

/** "claude-opus-5-6" and "anthropic/claude-3-5-sonnet" are "Opus" and "Sonnet"; any other model keeps its id. */
export function modelName(model: string): string {
  const family = /(?:^|\/)claude-(?:\d[\d.-]*-)?([a-z]+)/.exec(model)?.[1];
  return family ? family[0]!.toUpperCase() + family.slice(1) : model;
}

const HARNESSES: Record<string, string> = { agy: 'Antigravity', codex: 'Codex', opencode: 'OpenCode' };

/** What a ticket ran on: its model, or the harness when Usage has no calls from it. */
export function ranOn(c: TicketCost): string {
  if (c.model) return modelName(c.model);
  return c.harness ? HARNESSES[c.harness] ?? c.harness : '';
}

const cents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** An amount, or a dash when it is not known. `short` drops the cents from $100 up, for a headline number. */
export function money(usd: number | null, short = false): string {
  if (usd === null) return DASH;
  if (usd > 0 && usd < 0.005) return '<$0.01';
  return (short && usd >= 99.995 ? whole : cents).format(usd);
}

const count = (n: number, one: string): string => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;

/** A ticket's cost by exact model, and what its cost leaves out. */
export function costDetail(c: TicketCost): string {
  if (!c.models.length) return 'Usage has no calls from this ticket’s sessions.';
  const lines = c.models.map((m) => `${m.model}: ${m.priced ? money(m.costUsd) : 'no known price'}, ${count(m.calls, 'call')}`);
  return lines.join('\n');
}

/** How many of the tickets have no known cost, or nothing. */
export function unknownNote(t: Totals): string {
  return t.unknown ? `${count(t.unknown, 'ticket')} ${t.unknown === 1 ? 'has' : 'have'} no known cost.` : '';
}
