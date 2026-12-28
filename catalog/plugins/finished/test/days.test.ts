import { describe, expect, it } from 'vitest';
import { countOf, finishedByDay, type QueueTicket } from '../src/days';

// A zone with a clock change, whatever the machine's own is.
process.env.TZ = 'America/New_York';

const ticket = (id: string, closed: string | undefined, more: Partial<QueueTicket> = {}): QueueTicket => ({ id, title: `Title ${id}`, status: 'done', vault: 'a', closed, ...more });
const ids = (days: ReturnType<typeof finishedByDay>, day: string) => (days.get(day) ?? []).flatMap((g) => g.tickets.map((t) => t.id));

describe('finishedByDay', () => {
  it('puts a ticket on the local day, either side of midnight', () => {
    // Midnight at the end of 15 December in New York is 05:00 UTC on the 16th.
    const days = finishedByDay([ticket('A-1', '2026-12-16T04:59:59Z'), ticket('A-2', '2026-12-16T05:00:00Z')]);
    expect(ids(days, '2026-12-15')).toEqual(['A-1']);
    expect(ids(days, '2026-12-16')).toEqual(['A-2']);
  });

  it('keeps the days right across a clock change', () => {
    // Clocks go forward on 8 March 2026: midnight is 05:00 UTC before it and 04:00 UTC after.
    const days = finishedByDay([
      ticket('A-1', '2026-03-08T04:30:00Z'),
      ticket('A-2', '2026-03-09T03:30:00Z'),
      ticket('A-3', '2026-03-09T04:30:00Z'),
    ]);
    expect(ids(days, '2026-03-07')).toEqual(['A-1']);
    expect(ids(days, '2026-03-08')).toEqual(['A-2']);
    expect(ids(days, '2026-03-09')).toEqual(['A-3']);
  });

  it('leaves out tickets with no close time, open ones and dropped ones', () => {
    const days = finishedByDay([ticket('A-1', undefined), ticket('A-2', 'soon'), ticket('A-3', '2026-12-16T12:00:00Z', { status: 'dropped' }), ticket('A-4', '2026-12-16T12:00:00Z', { status: 'review' })]);
    expect(days.size).toBe(0);
  });

  it('groups by project, the last finished first, and can keep one project', () => {
    const list = [ticket('A-1', '2026-12-16T12:00:00Z'), ticket('B-1', '2026-12-16T13:00:00Z', { vault: 'b' }), ticket('A-2', '2026-12-16T14:00:00Z')];
    const day = finishedByDay(list).get('2026-12-16')!;
    expect(day.map((g) => [g.vault, g.tickets.map((t) => t.id)])).toEqual([['a', ['A-2', 'A-1']], ['b', ['B-1']]]);
    expect(countOf(day)).toBe(3);
    expect(countOf(finishedByDay(list, 'b').get('2026-12-16'))).toBe(1);
  });
});
