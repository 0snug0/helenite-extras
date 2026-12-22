import { describe, expect, it } from 'vitest';
import { parseQuery } from '../src/query';
import { nothingFound, pickNotes, runSearch, summary, type NoteHit } from '../src/search';

const note = (path: string, mtime = 0) => ({ path, stat: { mtime } });
const many = (n: number) => Array.from({ length: n }, (_, i) => note(`${i}.md`));

function go(notes: ReturnType<typeof note>[], read: (n: { path: string }) => Promise<string>, limit?: number) {
  const hits: NoteHit[] = [];
  const stop = new AbortController();
  const done = runSearch({ notes, query: parseQuery('map'), read, onHits: (h) => void hits.push(...h), signal: stop.signal, limit });
  return { hits, stop, done };
}

describe('pickNotes', () => {
  it('puts the last changed first and leaves sessions out until asked', () => {
    const notes = [note('a.md', 1), note('Chats/s.md', 3), note('b.md', 2), note('Chats notes.md', 0)];
    expect(pickNotes(notes, false).map((n) => n.path)).toEqual(['b.md', 'a.md', 'Chats notes.md']);
    expect(pickNotes(notes, true)[0].path).toBe('Chats/s.md');
  });
});

describe('runSearch', () => {
  it('reports matching notes in order and skips one that cannot be read', async () => {
    const r = go(many(40), async (n) => {
      if (n.path === '3.md') throw new Error('gone');
      return Number.parseInt(n.path, 10) % 3 ? 'no' : 'the map';
    });
    expect(await r.done).toEqual({ limited: false });
    expect(r.hits.map((h) => h.note.path).slice(0, 3)).toEqual(['0.md', '6.md', '9.md']);
    expect(r.hits).toHaveLength(13);
  });
  it('stops at the limit, and says so only when more match', async () => {
    const over = go(many(30), async () => 'map', 20);
    expect(await over.done).toEqual({ limited: true });
    expect(over.hits).toHaveLength(20);
    expect(await go(many(20), async () => 'map', 20).done).toEqual({ limited: false });
  });
  it('reports and reads nothing more once cancelled', async () => {
    let reads = 0;
    const r = go(many(100), async () => {
      if (++reads === 20) r.stop.abort();
      return 'map';
    });
    expect(await r.done).toBeNull();
    expect(r.hits).toHaveLength(16);
    expect(reads).toBe(32);
  });
});

describe('the words over the results', () => {
  const hits = (n: number) => Array.from({ length: n }, () => ({ note: note('a.md'), lines: [{ line: 0, parts: [] }] }));
  it('counts matches and notes', () => {
    expect(summary(hits(1), false)).toBe('1 match in 1 note');
    expect(summary(hits(3), false)).toBe('3 matches in 3 notes');
    expect(summary(hits(200), true)).toBe('200 matches. Stopped at 200 notes: add a word to narrow it.');
  });
  it('says when sessions were left out', () => {
    expect(nothingFound(parseQuery('ofline'), true)).toBe('No note contains “ofline”. Agent sessions were not searched.');
    expect(nothingFound(parseQuery('a "b c"'), false)).toBe('No note contains “a” and “b c”.');
  });
});
