import { describe, expect, it } from 'vitest';
import { isSession, places, rows, snippet, type Ref, type Source } from '../src/links';
import { docFile, lane, ticketsFor, type QueueTicket } from '../src/tickets';

const ticket = (o: Partial<QueueTicket> & { id: string }): QueueTicket => ({ title: o.id, status: 'backlog', vault: 'me', docs: ['Ideas/Plan.md'], ...o });
const has = (...paths: string[]) => (p: string) => paths.includes(p);

describe('tickets', () => {
  it('matches the docs of this project only', () => {
    const all = [ticket({ id: 'A-1' }), ticket({ id: 'B-1', vault: 'other' }), ticket({ id: 'A-2', docs: ['Other.md'] }), ticket({ id: 'A-3', docs: undefined })];
    expect(ticketsFor(all, 'me', 'Ideas/Plan.md', has()).map((t) => t.id)).toEqual(['A-1']);
  });

  it('lists the newest first', () => {
    const all = [ticket({ id: 'A-9', created: '2026-01-01T00:00:00Z' }), ticket({ id: 'A-10', created: '2026-02-01T00:00:00Z' })];
    expect(ticketsFor(all, 'me', 'Ideas/Plan.md', has()).map((t) => t.id)).toEqual(['A-10', 'A-9']);
  });

  it('reads a folder ticket’s paths in that folder, when the file is there', () => {
    expect(docFile('docs/a.md', 'app', has('app/docs/a.md', 'docs/a.md'))).toBe('app/docs/a.md');
    expect(docFile('app/docs/a.md', 'app', has('app/docs/a.md'))).toBe('app/docs/a.md');
    expect(docFile('docs/a.md', 'app', has('docs/a.md'))).toBe('docs/a.md');
    expect(docFile('docs/a.md', '.', has())).toBe('docs/a.md');
    const all = [ticket({ id: 'A-1', folder: 'app', docs: ['docs/a.md'] })];
    expect(ticketsFor(all, 'me', 'docs/a.md', has('app/docs/a.md', 'docs/a.md'))).toEqual([]);
  });

  it('names the lane as the board does', () => {
    expect(lane({ status: 'eng-ready' }).lane).toBe('Up next');
    expect(lane({ status: 'review' })).toEqual({ lane: 'Needs you', tone: 'warning' });
    expect(lane({ status: 'done' })).toEqual({ lane: 'Done', tone: 'success' });
  });
});

const ref = (line: number, col = 0): Ref => ({ position: { start: { line, col }, end: { line, col: col + 6 } } });
const source = (path: string, o: Partial<Source> = {}): Source => ({ path, ctime: 0, refs: [ref(0)], ...o });
const session = (path: string, created: string, title?: string) => source(path, { frontmatter: { helenite: 'session', created, title } });

describe('rows', () => {
  it('counts each linking line once, and properties only when there is nothing else', () => {
    expect(places([ref(4), ref(2, 3), ref(4, 9), { link: 'x' }])).toMatchObject([{ line: 2 }, { line: 4, col: 0 }]);
    expect(places([{ link: 'x' }])).toEqual([null]);
  });

  it('keeps sessions apart, newest first, and leaves the open note out', () => {
    const got = rows(
      [source('b.md'), source('Plan.md'), session('Chats/old.md', '2026-01-01T00:00:00Z', 'Old'), session('Chats/new.md', '2026-02-01T00:00:00Z'), source('a.md', { refs: [ref(1), ref(3)] }), source('Chats/loose.md')],
      'Plan.md',
    );
    expect(got.notes.map((n) => [n.path, n.at?.line])).toEqual([['a.md', 1], ['a.md', 3], ['b.md', 0], ['Chats/loose.md', 0]]);
    expect(got.sessions.map((s) => s.name)).toEqual(['new', 'Old']);
  });

  it('only calls a note in Chats/ with the session mark a session', () => {
    expect(isSession({ path: 'Notes/x.md', frontmatter: { helenite: 'session' } })).toBe(false);
    expect(isSession({ path: 'Chats/x.md' })).toBe(false);
  });
});

describe('snippet', () => {
  const at = (line: number, col: number) => ({ line, col, end: col });

  it('reads the line as plain words', () => {
    const text = 'x\n- [ ] **Pack** the [[Packing list|list]] and [map](Map.md)';
    expect(snippet(text, at(1, 19))).toBe('Pack the list and map');
    expect(snippet('> ## See [[Packing list]]', at(0, 9))).toBe('See Packing list');
  });

  it('cuts a long lead so the link shows', () => {
    const line = `${'word '.repeat(20)}[[Plan]] after`;
    expect(snippet(line, at(0, 100))).toMatch(/^…(word ){3,6}Plan after$/);
  });

  it('says where a property link is', () => {
    expect(snippet('', null)).toBe('In its properties');
  });
});
