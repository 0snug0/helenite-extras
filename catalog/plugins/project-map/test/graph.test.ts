import { describe, expect, it } from 'vitest';
import { buildGraph, type GraphInput, type MapNote, type QueueTicket } from '../src/graph';

const ticket = (id: string, more: Partial<QueueTicket> = {}): QueueTicket => ({ id, title: `Title ${id}`, status: 'done', vault: 'a', created: '2026-12-01T10:00:00Z', ...more });
const note = (path: string, more: Partial<MapNote> = {}): MapNote => ({ path, title: path, at: Date.parse('2026-12-02T10:00:00Z'), ...more });
const graph = (input: Partial<GraphInput>) => buildGraph({ tickets: [], here: 'a', all: false, notes: [], resolved: {}, ...input });
const lines = (g: ReturnType<typeof graph>) => g.links.map((l) => l.map((i) => g.dots[i]!.key).sort().join(' + ')).sort();
const keys = (g: ReturnType<typeof graph>) => g.dots.map((d) => d.key).sort();

describe('buildGraph', () => {
  it('joins a ticket to its initiative, its blockers, the sessions that filed and built it, and its documents', () => {
    const g = graph({
      tickets: [ticket('A-1', { kind: 'initiative' }), ticket('A-2'), ticket('A-3', { parent: 'A-1', blockers: ['A-2'], by: 's1', session: 's2', docs: ['Design.md'] })],
      notes: [note('Chats/one.md', { session: ['s1'] }), note('Chats/two.md', { session: ['h2', 's2'] }), note('Design.md')],
    });
    expect(lines(g)).toEqual(['note:Design.md + ticket:A-3', 'session:Chats/one.md + ticket:A-3', 'session:Chats/two.md + ticket:A-3', 'ticket:A-1 + ticket:A-3', 'ticket:A-2 + ticket:A-3']);
    expect(g.dots.find((d) => d.key === 'ticket:A-1')).toMatchObject({ big: true, links: 1 });
    expect(g.dots.find((d) => d.key === 'ticket:A-3')!.links).toBe(5);
  });

  it('finds a session by either of its ids', () => {
    const notes = [note('Chats/x.md', { session: ['started-as', 'after-clear'] })];
    for (const session of ['started-as', 'after-clear']) expect(graph({ tickets: [ticket('A-1', { session })], notes }).links).toHaveLength(1);
  });

  it('draws one line when a session both filed and built a ticket', () => {
    const g = graph({ tickets: [ticket('A-1', { by: 's1', session: 's1' })], notes: [note('Chats/one.md', { session: ['s1'] })] });
    expect(g.links).toHaveLength(1);
  });

  it('leaves out a session with no note, a document that is gone and a ticket that is not there', () => {
    const g = graph({ tickets: [ticket('A-1', { by: 'user', session: 'gone', docs: ['Gone.md'], parent: 'A-9', blockers: ['A-8'] })] });
    expect(g).toEqual({ dots: [], links: [] });
  });

  it('leaves out dots with no links, and keeps the lines right after', () => {
    const g = graph({ tickets: [ticket('A-0'), ticket('A-1'), ticket('A-2', { blockers: ['A-1'] })], notes: [note('Alone.md'), note('x.md'), note('y.md')], resolved: { 'x.md': { 'y.md': 2, 'Picture.png': 1 }, 'y.md': { 'x.md': 1 } } });
    expect(keys(g)).toEqual(['note:x.md', 'note:y.md', 'ticket:A-1', 'ticket:A-2']);
    expect(lines(g)).toEqual(['note:x.md + note:y.md', 'ticket:A-1 + ticket:A-2']);
  });

  it('shows another project only when asked, and never takes its documents for notes of this one', () => {
    const input = { tickets: [ticket('A-1', { blockers: ['B-1'] }), ticket('B-1', { vault: 'b', docs: ['README.md'], by: 's1' })], notes: [note('README.md'), note('Chats/one.md', { session: ['s1'] })] };
    expect(graph(input).dots).toEqual([]);
    expect(lines(graph({ ...input, all: true }))).toEqual(['session:Chats/one.md + ticket:B-1', 'ticket:A-1 + ticket:B-1']);
  });

  it('works with the queue off: notes and the sessions that link to them', () => {
    const g = graph({ here: null, notes: [note('Chats/one.md', { session: ['s1'] }), note('Plan.md')], resolved: { 'Chats/one.md': { 'Plan.md': 1 } } });
    expect(keys(g)).toEqual(['note:Plan.md', 'session:Chats/one.md']);
  });

  it('dates a document no later than the day its ticket closed, however new its file is', () => {
    const closed = '2026-12-01T12:00:00Z';
    const g = graph({ tickets: [ticket('A-1', { docs: ['Design.md'], closed })], notes: [note('Design.md')] });
    expect(g.dots.find((d) => d.kind === 'note')!.at).toBe(Date.parse(closed));
  });
});
