import { describe, expect, it } from 'vitest';
import { buildIndex, propertyTags, type NoteInput } from '../src/index';
import { lineText, tagAt } from '../src/line';
import { rows } from '../src/tree';

const note = (path: string, tags: [string, number][] = [], frontmatter?: Record<string, unknown>, mtime = 0): NoteInput => ({
  path,
  name: path.replace(/\.md$/, ''),
  mtime,
  cache: { tags: tags.map(([tag, line]) => ({ tag, position: { start: { line } } })), frontmatter },
});

describe('buildIndex', () => {
  const index = buildIndex([
    note('a.md', [['#Trip', 4], ['#trip/japan', 2]]),
    note('b.md', [['#trip', 0]], { tags: ['trip/japan/kyoto'] }, 5),
    note('c.md', [], { tag: 'money, trip' }),
    note('Chats/s.md', [['#trip', 1], ['#agent', 2]]),
  ]);

  it('counts #Trip and #trip as one tag, and a parent counts each note once', () => {
    expect(index.get('trip')!.name).toBe('Trip');
    expect(index.get('trip')!.notes.map((n) => [n.path, n.lines])).toEqual([['b.md', [0]], ['a.md', [2, 4]], ['c.md', []]]);
  });

  it('lists a tag under each parent and leaves out Chats/', () => {
    expect([...index.keys()].sort()).toEqual(['money', 'trip', 'trip/japan', 'trip/japan/kyoto']);
  });

  it('reads tags and tag, a list or one line', () => {
    expect(propertyTags({ Tags: ['a', '#b'], tag: 'c d,e', title: 'x' })).toEqual(['a', '#b', 'c', 'd', 'e']);
    expect([...buildIndex([note('n.md', [], { tags: ['2026', '#ok/', null] })]).keys()]).toEqual(['ok']);
  });

  it('orders tags under their parents, by count or name, and keeps the parents of a match', () => {
    expect(rows(index, 'count', '').map((r) => [r.tag.key, r.depth])).toEqual([['trip', 0], ['trip/japan', 1], ['trip/japan/kyoto', 2], ['money', 0]]);
    expect(rows(index, 'name', '')[0]!.tag.key).toBe('money');
    expect(rows(index, 'count', '#KYO').map((r) => r.tag.key)).toEqual(['trip', 'trip/japan', 'trip/japan/kyoto']);
    expect(rows(index, 'count', 'zzz')).toEqual([]);
  });
});

describe('lines', () => {
  it('drops the marks that only shape a line', () => {
    expect(lineText('- [ ] Pay #money')).toBe('Pay #money');
    expect(lineText('> ## Head #a')).toBe('Head #a');
    expect(lineText('#first tag')).toBe('#first tag');
  });

  it('finds the tag at a column', () => {
    expect(tagAt('a #x/y b', 4)).toEqual({ tag: '#x/y', from: 2, to: 6 });
    expect(tagAt('a #x b', 5)).toBeNull();
  });
});
