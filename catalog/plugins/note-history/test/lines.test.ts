import { describe, expect, it } from 'vitest';
import { compare, counts, nearChanges, summary } from '../src/lines';
import { byDay, isSession, isTick } from '../src/rules';

const show = (before: string, after: string) => compare(before, after).map((l) => `${{ same: ' ', added: '+', removed: '-' }[l.kind]}${l.text}`);

describe('lines', () => {
  it('finds what went and what came', () => {
    expect(show('a\nb\nc\nd', 'a\nx\nc\nd\ne')).toEqual([' a', '-b', '+x', ' c', ' d', '+e']);
    expect(show('fri\nsat\nsun', 'fri\nrain')).toEqual([' fri', '-sat', '-sun', '+rain']);
    expect(show('', 'a')).toEqual(['+a']);
    expect(show('a', '')).toEqual(['-a']);
    expect(show('a\r\nb', 'a\nb\n')).toEqual([' a', ' b', '+']);
    expect(show('a\nb', 'a\nc\n')).toEqual([' a', '-b', '+c']);
  });

  it('gives both texts back, for texts of all sorts', () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let i = 0; i < 400; i++) {
      const text = () => Array.from({ length: 1 + random(14) }, () => 'abcd'[random(4)]!).join('\n');
      const [a, b] = [text(), text()];
      const all = compare(a, b);
      expect(all.filter((l) => l.kind !== 'added').map((l) => l.text).join('\n')).toBe(a);
      expect(all.filter((l) => l.kind !== 'removed').map((l) => l.text).join('\n')).toBe(b);
    }
  });

  it('is quick for a long note written anew', () => {
    const text = (word: string) => Array.from({ length: 20_000 }, (_, i) => `${word} ${i}`).join('\n');
    const from = performance.now();
    expect(counts(compare(text('old'), text('new')))).toEqual({ added: 20_000, removed: 20_000 });
    expect(performance.now() - from).toBeLessThan(2000);
  });

  it('shows two lines beside a change and tells the rest as a number', () => {
    const before = Array.from({ length: 20 }, (_, i) => `l${i}`).join('\n');
    const got = nearChanges(compare(before, before.replace('l10', 'new')));
    expect(got.map((l) => (l.kind === 'gap' ? l.count : l.text))).toEqual([8, 'l8', 'l9', 'l10', 'new', 'l11', 'l12', 7]);
  });

  it('says how much in words', () => {
    expect(summary({ added: 1, removed: 2 })).toBe('1 added, 2 removed');
    expect(summary({ added: 0, removed: 3 })).toBe('3 removed');
  });
});

describe('rules', () => {
  it('knows a session note by its property only', () => {
    expect(isSession('---\ntitle: x\nhelenite: session\n---\n')).toBe(true);
    expect(isSession('---\r\nhelenite: "session"\r\n---\r\n')).toBe(true);
    expect(isSession('text\n---\nhelenite: session\n---\n')).toBe(false);
    expect(isSession('---\nhelenite: sessions\n---\n')).toBe(false);
  });

  it('knows a tick', () => {
    expect(isTick('- [ ] a\n', '- [x] a\n')).toBe(true);
    expect(isTick('  1. [x] a', '  1. [ ] a')).toBe(true);
    expect(isTick('- [ ] a', '- [x] b')).toBe(false);
    expect(isTick('- [ ] a\n- [ ] b', '- [x] a\n- [x] b')).toBe(false);
  });

  it('groups rows by day, newest first', () => {
    const at = (d: number, h: number) => ({ at: new Date(2026, 11, d, h).getTime() });
    const got = byDay([at(21, 18), at(22, 9), at(23, 9), at(23, 14)], at(23, 15).at);
    expect(got.map((g) => g.changes.length)).toEqual([2, 1, 1]);
    expect(got[0]!.day).toBe('Today');
    expect(got[1]!.day).toBe('Yesterday');
    expect(got[0]!.changes[0]).toEqual(at(23, 14));
  });
});
