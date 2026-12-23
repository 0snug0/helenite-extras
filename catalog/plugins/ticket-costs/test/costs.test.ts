import { describe, expect, it } from 'vitest';
import { sessionStarts, ticketCosts, type CostCall, type CostTicket } from '../src/costs';
import { byModel, costDetail, inPeriod, median, modelName, money, ranOn, totals } from '../src/summary';

const day = (d: number, h = 0) => Date.UTC(2026, 10, d, h);
const iso = (ts: number) => new Date(ts).toISOString().replace('.000Z', 'Z');
const started = (ts: number, session: string, what = 'session') => `${iso(ts)} Started a ${what} with Queue worker (session ${session}) on branch worktree-x.`;
const ticket = (id: string, log: string[], more: Partial<CostTicket> = {}): CostTicket => ({ id, title: `Title of ${id}`, created: iso(day(1)), log, ...more });
const call = (sessionId: string, ts: number, costUsd: number | null, more: Partial<CostCall> = {}): CostCall => ({ sessionId, ts, costUsd, model: 'claude-opus-5-6', ...more });

describe('sessionStarts', () => {
  it('finds design and work sessions in the log, and those only the ticket names', () => {
    const t = ticket('A-1', [
      started(day(2), 'design', 'design session'),
      `${iso(day(3))} Started a session with Queue worker on request (session work-1) on branch worktree-x.`,
      `${iso(day(4))} A note that says Started a session with x (session no) on branch worktree-x.`,
    ], { prepSession: 'design', session: 'work-2' });
    expect(sessionStarts(t)).toEqual([
      { session: 'design', at: day(2) },
      { session: 'work-1', at: day(3) },
      { session: 'work-2', at: day(1) },
    ]);
  });
});

describe('ticketCosts', () => {
  it('adds up every session of a ticket, and leaves out chats that belong to none', () => {
    const [c] = ticketCosts([ticket('A-1', [started(day(2), 'd', 'design session'), started(day(3), 'w')])],
      [call('d', day(2, 1), 1), call('w', day(3, 1), 2), call('chat', day(3, 2), 50), { ts: day(3), model: 'x', costUsd: 9 }]);
    expect(c).toMatchObject({ id: 'A-1', costUsd: 3, last: day(3, 1) });
  });

  it('splits a session that did several tickets by when each started, counting no call twice', () => {
    const tickets = [ticket('A-2', [started(day(3), 's')]), ticket('A-1', [started(day(2), 's')], { session: 's' }), ticket('A-3', [started(day(4), 's')])];
    const calls = [call('s', day(1, 23), 1), call('s', day(2, 5), 2), call('s', day(3), 4), call('s', day(3, 9), 8), call('s', day(5), 16)];
    const costs = ticketCosts(tickets, calls);
    expect(Object.fromEntries(costs.map((c) => [c.id, c.costUsd]))).toEqual({ 'A-1': 3, 'A-2': 12, 'A-3': 16 });
    expect(costs.reduce((n, c) => n + c.costUsd!, 0)).toBe(31);
    expect(costs.flatMap((c) => c.models).reduce((n, m) => n + m.calls, 0)).toBe(calls.length);
  });

  it('counts a session once when the log names it twice', () => {
    const [c] = ticketCosts([ticket('A-1', [started(day(2), 's'), started(day(3), 's')], { session: 's', prepSession: 's' })], [call('s', day(2, 1), 1), call('s', day(4), 2)]);
    expect(c!.costUsd).toBe(3);
  });

  it('gives a dash, not $0.00, to a ticket with no known cost, and lists it last', () => {
    const costs = ticketCosts([
      ticket('NONE-1', [started(day(9), 'codex')], { harness: 'codex' }),
      ticket('NONE-2', [started(day(8), 'f')]),
      ticket('A-1', [started(day(2), 'a')]),
      ticket('NEVER-1', []),
    ], [call('a', day(2), 0.5), call('f', day(8), null, { model: 'claude-fable-5-2' })]);
    expect(costs.map((c) => [c.id, money(c.costUsd), ranOn(c)])).toEqual([['A-1', '$0.50', 'Opus'], ['NONE-1', '–', 'Codex'], ['NONE-2', '–', 'Fable']]);
    expect(costDetail(costs[2]!)).toBe('claude-fable-5-2: no known price, 1 call');
  });

  it('names the model its own sessions ran on, not a costlier subagent', () => {
    const [c] = ticketCosts([ticket('A-1', [started(day(2), 's')])], [
      call('s', day(2), 1, { model: 'claude-sonnet-5-6' }),
      call('s', day(2, 1), 5, { origin: 'subagent' }),
    ]);
    expect(c).toMatchObject({ model: 'claude-sonnet-5-6', costUsd: 6 });
    expect(c!.models.map((m) => m.model)).toEqual(['claude-opus-5-6', 'claude-sonnet-5-6']);
  });
});

describe('the figures', () => {
  const costs = ticketCosts(
    [['A-1', 18.4, 'claude-opus-5-5'], ['A-2', 11.75, 'claude-opus-5-6'], ['A-3', 6.2, 'claude-sonnet-5-6'], ['A-4', null, 'claude-fable-5-2']].map(([id]) => ticket(id as string, [started(day(id === 'A-1' ? 2 : 20), id as string)])),
    [call('A-1', day(2), 18.4, { model: 'claude-opus-5-5' }), call('A-2', day(20), 11.75), call('A-3', day(20), 6.2, { model: 'claude-sonnet-5-6' }), call('A-4', day(20), null, { model: 'claude-fable-5-2' })],
  );

  it('takes the tickets last worked on in the period', () => {
    expect(inPeriod(costs, '7', day(21)).map((c) => c.id)).toEqual(['A-2', 'A-3', 'A-4']);
    expect(inPeriod(costs, '30', day(21))).toHaveLength(4);
    expect(inPeriod(costs, 'all', day(400))).toHaveLength(4);
  });

  it('totals them, with the middle ticket as the typical one', () => {
    expect(totals(costs)).toEqual({ tickets: 4, unknown: 1, total: 18.4 + 11.75 + 6.2, typical: 11.75 });
    expect(totals([])).toEqual({ tickets: 0, unknown: 0, total: null, typical: null });
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it('groups them by model family', () => {
    expect(byModel(costs).map((r) => [r.name, r.tickets, money(r.typical), money(r.total)])).toEqual([
      ['Opus', 2, '$15.08', '$30.15'],
      ['Sonnet', 1, '$6.20', '$6.20'],
      ['Fable', 1, '–', '–'],
    ]);
    expect(byModel(costs)[0]!.models).toEqual(['claude-opus-5-5', 'claude-opus-5-6']);
  });

  it('writes amounts and models', () => {
    expect([money(0), money(0.001), money(1234.5), money(1234.5, true), money(99.99, true)]).toEqual(['$0.00', '<$0.01', '$1,234.50', '$1,235', '$99.99']);
    expect(['claude-3-5-sonnet-20241022', 'anthropic/claude-opus-5-6', 'kev:4b'].map(modelName)).toEqual(['Sonnet', 'Opus', 'kev:4b']);
  });
});
