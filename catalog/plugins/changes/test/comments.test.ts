// Where a comment belongs, the message the comments become, and keeping them.
import { describe, expect, it } from 'vitest';
import { anchorAt, CommentStore, finder, message, type Comment } from '../src/comments';
import { parseDiff, type Line } from '../src/lines';

const comment = (over: Partial<Comment> = {}): Comment => ({ id: 'a', key: 'src/a.ts', path: 'src/a.ts', removed: false, n: 2, line: 'two', text: 'Why two?', ...over });

describe('finding the line', () => {
  const lines = (out: string) => parseDiff(out, 40)!;
  const before = lines('@@ -1,3 +1,3 @@\n one\n-2\n+two\n three\n');

  it('goes by number, side and text together', () => {
    const find = finder(before);
    expect(find(comment())).toBe(2);
    expect(find(comment({ removed: true, line: '2' }))).toBe(1);
    expect(find(comment({ removed: true }))).toBe(-1);
    expect(find(comment({ n: 30 }))).toBe(-1);
  });

  it('never lands on another line: not when the text changed, nor when a line came in above it', () => {
    expect(finder(lines('@@ -1,3 +1,3 @@\n one\n-2\n+two!\n three\n'))(comment())).toBe(-1);
    expect(finder(lines('@@ -1,3 +1,4 @@\n+zero\n one\n-2\n+two\n three\n'))(comment())).toBe(-1);
    expect(finder([])(comment())).toBe(-1);
  });

  it('finds the line an anchor was made from, also in a second hunk', () => {
    const all = lines('@@ -1,1 +1,2 @@\n a\n+b\n@@ -20,2 +21,2 @@\n-x\n+x\n y\n');
    all.forEach((l: Line, i) => l.kind !== 'gap' && expect(finder(all)(anchorAt({ key: 'k', path: 'k' }, l))).toBe(i));
  });
});

describe('the message', () => {
  it('has each comment once, by file and line, with the line quoted', () => {
    const text = message([
      comment({ id: '3', path: 'src/b.ts', n: 1, removed: true, line: '  gone()', text: ' Keep this.\nIt is used. ' }),
      comment({ id: '2', n: 10, line: '', text: 'Drop the blank line.' }),
      comment({ id: '1', n: 9, line: '\tconst a = `x`;', text: 'Plain quotes.' }),
    ]);
    expect(text).toBe([
      '3 comments on the changes. A line may have moved since: go by the quoted line, not only by its number.',
      '`src/a.ts`, line 9:\n> `` const a = `x`; ``', 'Plain quotes.',
      '`src/a.ts`, line 10:\n> (an empty line)', 'Drop the blank line.',
      '`src/b.ts`, removed line 1:\n> `gone()`', 'Keep this.\nIt is used.',
    ].join('\n\n'));
    expect(message([comment()])).toMatch(/^A comment on the changes\./);
  });

  it('cuts a very long line', () => {
    expect(message([comment({ line: 'x'.repeat(2000) })])).toContain(`\`${'x'.repeat(300)}…\``);
  });
});

describe('the store', () => {
  function disk(data: unknown = null) {
    const d = { data, load: async () => structuredClone(d.data), save: async (next: unknown) => void (d.data = structuredClone(next)) };
    return d;
  }
  const store = (d: ReturnType<typeof disk>, changed: (p: string) => void = () => {}) => new CommentStore(d, changed, (e) => { throw e; });

  it('keeps comments by worktree for the next start', async () => {
    const d = disk();
    const told: string[] = [];
    const s = store(d, (p) => told.push(p));
    s.put('/w1', comment());
    s.put('/w1', comment({ id: 'b' }));
    s.put('/w1', comment({ text: 'Changed.' }));
    s.put('/w2', comment({ id: 'c' }));
    await s.settled();
    expect(told).toEqual(['/w1', '/w1', '/w1', '/w2']);
    const again = store(d);
    await again.load();
    expect(again.of('/w1').map((c) => [c.id, c.text])).toEqual([['a', 'Changed.'], ['b', 'Why two?']]);
    expect(again.of('/w2')).toHaveLength(1);
  });

  it('takes away what was sent, but not a comment that was changed while it was on its way', async () => {
    const s = store(disk());
    s.put('/w', comment());
    s.put('/w', comment({ id: 'b' }));
    const sent = s.of('/w');
    s.put('/w', comment({ id: 'b', text: 'Changed.' }));
    s.remove('/w', sent);
    expect(s.of('/w').map((c) => c.text)).toEqual(['Changed.']);
    await s.settled();
  });

  it('leaves what another window saved for other worktrees, and reads past what it does not know', async () => {
    const d = disk({ comments: { '/w': [comment(), { id: 1 }, null], '/odd': 'x' } });
    const s = store(d);
    await s.load();
    expect([s.of('/w').length, s.of('/odd').length]).toEqual([1, 0]);
    (d.data as any).comments['/other'] = [comment({ id: 'z' })];
    s.remove('/w', s.of('/w'));
    await s.settled();
    expect(d.data).toEqual({ comments: { '/odd': 'x', '/other': [comment({ id: 'z' })] } });
  });
});
