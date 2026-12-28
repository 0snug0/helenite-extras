// The words on a row, and reading the Work queue plugin.
import { describe, expect, it } from 'vitest';
import { openTicket, readSessions, readTickets, replyTo } from '../src/queue';
import { ago, sizeText, sortOne, ticketId, type Facts, type Ticket } from '../src/sort';

const NOW = new Date(2026, 11, 24, 12).getTime();
const DAY = 86_400_000;
const facts = (name: string, o: Partial<Facts> = {}): Facts => ({ w: { path: `/r/${name}`, head: 'a' }, name, used: null, loss: null, active: NOW - 6 * DAY, ...o });
const t = (o: Partial<Ticket> = {}): Ticket => ({ id: 'GARDEN-31', title: 'Weather alerts', status: 'done', ...o });
const queue = (all: unknown, more: object = {}) => (id: string) => (id === 'core-work-queue' ? { snapshot: { all }, ...more } : null);

describe('a row', () => {
  const tickets = readTickets(queue([t(), t({ id: 'GARDEN-3', status: 'doing' })]));
  it('has the ticket\'s title and status, or the folder\'s name', () => {
    expect(sortOne(facts('garden-31-weather'), tickets, new Set(), NOW)).toMatchObject({ group: 'go', title: 'Weather alerts', sub: 'GARDEN-31 · Done · 6 days ago' });
    expect(sortOne(facts('try-new-map'), tickets, null, NOW)).toMatchObject({ group: 'go', title: 'try-new-map', sub: 'No ticket · 6 days ago' });
    expect(sortOne(facts('garden-3-x', { used: { text: 'Locked', detail: 'Locked', tone: 'success' } }), tickets, null, NOW)).toMatchObject({ group: 'use', sub: 'GARDEN-3 · Working · now' });
  });
  it('gives every reason on hover, and the one about lost work on the badge', () => {
    const r = sortOne(facts('garden-3-x', { loss: { text: '1 uncommitted', detail: 'One file', tone: 'warning' } }), tickets, new Set(), NOW);
    expect(r.reason).toEqual({ text: '1 uncommitted', detail: 'One file. Its ticket, GARDEN-3, is not finished', tone: 'warning' });
  });
  it('goes by the open ticket when two have the same id', () => {
    const two = readTickets(queue([t(), t({ status: 'ready' })]));
    expect(sortOne(facts('garden-31-weather'), two, new Set(), NOW).group).toBe('look');
  });
});

it('reads a ticket id only from the start of a name, up to a hyphen', () => {
  expect(['helenite-12-fix', 'HELENITE-12-fix', 'helenite-12', 'agent-a1b2', 'my-app-12-x', '12-x'].map(ticketId)).toEqual(['helenite-12', 'helenite-12', null, null, null, null]);
});

it('says when and how large', () => {
  expect([0, 1, 6, 13, 14, 21, 90, 800].map((d) => ago(NOW - d * DAY, NOW))).toEqual(['today', 'yesterday', '6 days ago', '13 days ago', '2 weeks ago', '3 weeks ago', '2 months ago', '2 years ago']);
  expect([500, 90e6, 999.6e6, 1.24e9, 150.4e9].map(sizeText)).toEqual(['< 1 MB', '90 MB', '1.0 GB', '1.2 GB', '150 GB']);
});

it('reads nothing from a queue that is off or shaped differently', async () => {
  for (const get of [() => null, () => ({}), queue('no'), () => ({ snapshot: null })]) {
    expect(readTickets(get)).toBeNull();
    expect(await readSessions(get)).toBeNull();
    expect(await openTicket(get, 'Q-1')).toBe(false);
  }
  const failing = queue([], { liveSessions: async () => { throw new Error('x'); }, openTicket: () => { throw new Error('x'); } });
  expect([await readSessions(failing), await openTicket(failing, 'Q-1')]).toEqual([null, false]);
  const ok = queue([null, t()], { liveSessions: async () => [{ sessionId: 'a' }, { sessionId: 'b', exited: true }], openTicket: async () => true });
  expect([[...(await readSessions(ok))!], await openTicket(ok, 'Q-1'), readTickets(ok)!.size]).toEqual([['a'], true, 1]);
});

describe('commenting on a ticket', () => {
  it('goes through the queue, and cannot when it is off or has no such call', async () => {
    const said: string[] = [];
    const on = { snapshot: { all: [] }, reply: async (id: string, text: string) => (said.push(`${id}: ${text}`), id === 'A-2' ? 'Not reached.' : undefined) };
    expect(await replyTo(() => on)!('A-1', 'x')).toBeNull();
    expect(await replyTo(() => on)!('A-2', 'y')).toBe('Not reached.');
    expect(said).toEqual(['A-1: x', 'A-2: y']);
    expect(replyTo(() => null)).toBeNull();
    expect(replyTo(() => ({ snapshot: { all: [] } }))).toBeNull();
  });
});
