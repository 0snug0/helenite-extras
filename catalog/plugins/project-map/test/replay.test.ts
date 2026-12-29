import { describe, expect, it } from 'vitest';
import type { Dot, QueueTicket } from '../src/graph';
import { daysOf, statusAt, stepMs } from '../src/replay';

// A zone with a clock change, whatever the machine's own is.
process.env.TZ = 'America/New_York';

const dot = (iso: string): Dot => ({ key: iso, kind: 'ticket', title: '', at: Date.parse(iso), big: false, links: 1 });
const at = (iso: string): number => Date.parse(iso);

describe('daysOf', () => {
  it('counts local days from the first dot to today, across a clock change', () => {
    // Clocks go forward on 8 March 2026: midnight is 05:00 UTC before it and 04:00 UTC after.
    const days = daysOf([dot('2026-03-09T12:00:00Z'), dot('2026-03-08T03:00:00Z')], at('2026-03-09T15:00:00Z'));
    expect(days.map((d) => new Date(d).toISOString())).toEqual(['2026-03-08T05:00:00.000Z', '2026-03-09T04:00:00.000Z', '2026-03-10T04:00:00.000Z']);
  });

  it('is only today with no dots, or with one that has no date', () => {
    const now = at('2026-12-28T15:00:00Z');
    expect(daysOf([], now)).toHaveLength(1);
    expect(daysOf([{ ...dot('2026-12-28T10:00:00Z'), at: 0 }], now)).toHaveLength(1);
  });
});

describe('statusAt', () => {
  const t: QueueTicket = { id: 'A-1', title: '', vault: 'a', status: 'done', created: '2026-12-01T10:00:00Z', closed: '2026-12-04T10:00:00Z' };

  it('follows the moves', () => {
    const moved = { ...t, moves: [{ to: 'backlog', at: t.created! }, { to: 'doing', at: '2026-12-02T10:00:00Z' }, { to: 'review', at: '2026-12-03T10:00:00Z' }, { to: 'done', at: t.closed! }] };
    expect(['2026-12-02T00:00:00Z', '2026-12-03T00:00:00Z', '2026-12-04T00:00:00Z', '2026-12-05T00:00:00Z'].map((d) => statusAt(moved, at(d)))).toEqual(['backlog', 'doing', 'review', 'done']);
  });

  it('is open until the day it closed, without moves', () => {
    expect(statusAt(t, at('2026-12-04T00:00:00Z'))).toBe('backlog');
    expect(statusAt(t, at('2026-12-05T00:00:00Z'))).toBe('done');
  });
});

it('plays a long project faster', () => {
  expect(stepMs(28)).toBe(220);
  expect(stepMs(300)).toBe(50);
  expect(stepMs(5000)).toBe(30);
});
