import { describe, expect, it } from 'vitest';
import { current, entries, match, plain } from '../src/headings';

const h = (heading: string, level: number, line: number) => ({ heading, level, position: { start: { line } } });

describe('entries', () => {
  it('reads the words and keeps equal headings apart', () => {
    const got = entries([h('**Pack** the [[Packing list|list]] ##', 1, 0), h('Why', 2, 4), h('Why', 2, 9), h('`a_b` and snake_case', 3, 12), h('', 4, 14)]);
    expect(got.map((e) => [e.id, e.text, e.line])).toEqual([['0', 'Pack the list', 0], ['1', 'Why', 4], ['2', 'Why', 9], ['3', 'a_b and snake_case', 12], ['4', 'Untitled heading', 14]]);
    expect(plain('An *old* [map](Map.md) ^here')).toBe('An old map');
    expect(plain('The `**kwargs**` of it')).toBe('The **kwargs** of it');
  });
});

describe('match', () => {
  const list = entries([h('A', 1, 0), h('B', 2, 1), h('B', 2, 5), h('C', 2, 9)]);

  it('matches drawn headings in order, the second of two equal ones too', () => {
    expect(match(list, [{ level: 1, raw: 'A' }, { level: 2, raw: 'B' }, { level: 2, raw: 'B ##' }, { level: 2, raw: 'C' }])).toEqual([0, 1, 2, 3]);
  });

  it('is not shifted by a heading the list does not have', () => {
    expect(match(list, [{ level: 2, raw: 'Elsewhere' }, { level: 2, raw: 'B' }, { level: 2, raw: 'C' }])).toEqual([-1, 1, 3]);
  });
});

describe('current', () => {
  const starts = [{ at: 2, index: 0 }, { at: 10, index: 1 }, { at: 30, index: 2 }];

  it('is the last one at or above the top, the first before any', () => {
    expect(current(starts, 0)).toBe(0);
    expect(current(starts, 10)).toBe(1);
    expect(current(starts, 29)).toBe(1);
    expect(current(starts, 99)).toBe(2);
    expect(current([], 5)).toBe(-1);
  });
});
