import { describe, expect, it } from 'vitest';
import { readData, setTick } from '../src/data';
import { openTicket, readTickets } from '../src/queue';
import { byDay, dayLabel, firstSince, split, stepsOf, type StepTicket } from '../src/steps';

const NOW = new Date(2026, 11, 23, 12).getTime();
const at = (daysBack: number) => new Date(NOW - daysBack * 86_400_000).toISOString();
const ticket = (id: string, daysBack: number, more: Partial<StepTicket> = {}): StepTicket => ({ id, title: `Title ${id}`, status: 'done', closed: at(daysBack), next: 'Install it.', ...more });

describe('stepsOf', () => {
  const since = firstSince(NOW);

  it('takes closed tickets with a step, newest first', () => {
    const list = [ticket('A-1', 2), ticket('A-2', 0), ticket('A-3', 1, { status: 'dropped' })];
    expect(stepsOf(list, since).map((s) => s.id)).toEqual(['A-2', 'A-3', 'A-1']);
  });

  it('leaves out open tickets, ones with no step and ones that say there is nothing to do', () => {
    const list = [
      ticket('A-1', 0, { status: 'review' }),
      ticket('A-2', 0, { next: undefined }),
      ticket('A-3', 0, { next: 'Nothing for you to do' }),
      ticket('A-4', 0, { next: ' nothing to do. ' }),
      ticket('A-5', 0, { next: 'Nothing' }),
      ticket('A-7', 0, { next: 'Nothing for you to do. The new table is on the Characters tab.' }),
      ticket('A-8', 0, { next: 'Nothing for you to do now.' }),
    ];
    expect(stepsOf(list, since)).toEqual([]);
    for (const next of ['Nothing works until you turn the plugin on.', 'Nothing for you to do now. When it lands, set your chapter to 33.']) {
      expect(stepsOf([ticket('A-6', 0, { next })], since)).toHaveLength(1);
    }
  });

  it('goes back 14 days on first use, and keeps a step after that', () => {
    const list = [ticket('A-1', 13), ticket('A-2', 15)];
    expect(stepsOf(list, since).map((s) => s.id)).toEqual(['A-1']);
    // The saved start does not move with the clock.
    const data = readData({ since }, NOW + 30 * 86_400_000);
    expect(stepsOf(list, data.since).map((s) => s.id)).toEqual(['A-1']);
  });
});

describe('ticks', () => {
  it('moves a ticked step, and back', () => {
    const steps = stepsOf([ticket('A-1', 0)], 0);
    let data = setTick(readData(null, NOW), steps[0]!.key, true);
    expect(split(steps, new Set(data.ticked))).toEqual({ todo: [], done: steps });
    data = setTick(data, steps[0]!.key, false);
    expect(split(steps, new Set(data.ticked))).toEqual({ todo: steps, done: [] });
  });

  it('shows a ticket closed a second time again', () => {
    const first = stepsOf([ticket('A-1', 3)], 0);
    const data = setTick(readData(null, NOW), first[0]!.key, true);
    const again = stepsOf([ticket('A-1', 0, { next: 'Reload it.' })], 0);
    expect(split(again, new Set(data.ticked)).todo).toEqual(again);
  });

  it('never changes a ticket, and survives bad saved data', () => {
    const list = [Object.freeze(ticket('A-1', 0))];
    expect(() => stepsOf(list, 0)).not.toThrow();
    expect(readData({ since: 'x', ticked: [1, 'a'] }, NOW)).toEqual({ since: firstSince(NOW), ticked: ['a'], unticked: [] });
  });
});

describe('days', () => {
  it('names and groups them', () => {
    expect(dayLabel(Date.parse(at(0)), NOW)).toBe('Today');
    expect(dayLabel(Date.parse(at(1)), NOW)).toBe('Yesterday');
    const days = byDay(stepsOf([ticket('A-1', 0), ticket('A-2', 0), ticket('A-3', 5)], 0), NOW);
    expect(days.map((d) => d.steps.length)).toEqual([2, 1]);
  });
});

describe('the queue', () => {
  it('is read only when it has the shape expected', async () => {
    expect(readTickets(() => undefined)).toBeNull();
    expect(readTickets(() => ({ snapshot: {} }))).toBeNull();
    expect(readTickets(() => ({ snapshot: { tickets: [] } }))).toEqual([]);
    expect(await openTicket(() => ({ snapshot: { tickets: [] }, openTicket: () => Promise.reject(new Error('no')) }), 'A-1')).toBe(false);
  });
});
