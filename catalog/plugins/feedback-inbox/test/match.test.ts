import { expect, it } from 'vitest';
import { matchReports, shownState, type MatchTicket } from '../src/match';
import { tickets, queueSnapshot } from '../src/queue';
import { parseReport } from '../src/report';

const report = (id: string, front = 'status: new') => parseReport(id, `/f/${id}.md`, `---\n${front}\n---\nx`);
const ticket = (id: string, more: Partial<MatchTicket>): MatchTicket => ({ id, status: 'done', ...more });
const A = '20261201-031247-bug-a';
const B = '20261202-040000-bug-b';
const match = (ids: string[], list: MatchTicket[]) => matchReports(ids.map((id) => report(id)), list);

it('covers two reports with one ticket, by file name or by time', () => {
  const found = match([A, B], [ticket('X-1', { body: `See ~/.helenite/feedback/${A}.md and 20261202-040000.` })]);
  expect([...found.values()]).toEqual(Array(2).fill({ ticket: 'X-1', lane: 'Done', tone: 'success', covered: true }));
});

it('takes only whole words', () => {
  expect(match([A], [ticket('X-1', { body: `${A}-again 120261201-031247 20261201-0312470` })]).size).toBe(0);
});

it('picks the open ticket, else the last closed, and a description over a log', () => {
  const old = ticket('X-1', { body: A, closed: '2026-12-01' });
  const late = ticket('X-2', { body: A, closed: '2026-12-09' });
  expect(match([A], [old, late]).get(A)?.ticket).toBe('X-2');
  expect(match([A], [late, ticket('X-3', { body: A, status: 'doing' }), old]).get(A)).toMatchObject({ ticket: 'X-3', lane: 'Working' });
  expect(match([A], [ticket('X-4', { log: [`found ${A}`], status: 'doing' }), old]).get(A)).toMatchObject({ ticket: 'X-1', covered: true });
});

it('a log only mentions, and a ticket with no description is read', () => {
  const found = match([A], [ticket('X-1', { log: ['2026-12-03T00:00:00Z also 20261201-031247 here'] })]);
  expect(found.get(A)).toMatchObject({ ticket: 'X-1', covered: false });
  expect(shownState(report(A), found.get(A))).toBe('new');
});

it('matches two reports from one second by file name only', () => {
  const [x, y] = ['20261201-031247-bug-x', '20261201-031247-bug-y'];
  expect(match([x, y], [ticket('X-1', { body: '20261201-031247' })]).size).toBe(0);
  expect([...match([x, y], [ticket('X-1', { body: `${y}.md` })]).keys()]).toEqual([y]);
});

it('matches a hand-named report only with its .md', () => {
  expect(match(['notes'], [ticket('X-1', { body: 'my notes' })]).size).toBe(0);
  expect(match(['notes'], [ticket('X-1', { body: 'feedback/notes.md' })]).size).toBe(1);
});

it('leaves dismissed and moved back reports alone, and gives a ticketed one its lane', () => {
  const list = [ticket('X-1', { body: A }), ticket('X-2', { status: 'review' })];
  expect(matchReports([report(A, 'status: dismissed')], list).size).toBe(0);
  expect(matchReports([report(A, 'status: new\nmatching: off')], list).size).toBe(0);
  expect(matchReports([report(A, 'status: ticketed\nticket: X-2')], list).get(A)).toMatchObject({ ticket: 'X-2', lane: 'Needs you' });
});

it('reads no tickets from a queue that is off or changed', () => {
  expect(tickets(queueSnapshot(null))).toEqual([]);
  expect(tickets(queueSnapshot({ snapshot: { tickets: [] } }))).toEqual([]);
  expect(tickets(queueSnapshot({ snapshot: { all: [null, { id: 1 }, { id: 'X', status: 'done' }] } }))).toHaveLength(1);
});
