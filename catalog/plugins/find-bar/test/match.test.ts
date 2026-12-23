import { describe, expect, it } from 'vitest';
import { countText, findAll, matchAt, matchFrom, patternOf, step, wordsOf } from '../src/match';

const text = 'Offline maps. Save offline.\nOFFLINE again.';
const all = findAll(text, 'offline');

describe('findAll', () => {
  it('ignores capital letters both ways', () => {
    expect(all).toEqual([{ from: 0, to: 7 }, { from: 19, to: 26 }, { from: 28, to: 35 }]);
    expect(findAll(text, 'OFFline')).toEqual(all);
  });
  it('takes every character as itself', () => {
    expect(findAll('a.b (a*b) [x] c:\\d $1 {2} a/b ^ | -', 'a.b')).toEqual([{ from: 0, to: 3 }]);
    for (const c of '.()*[]\\${}/^|-+?') expect(findAll(`x${c}y`, c), c).toEqual([{ from: 1, to: 2 }]);
    expect(() => new RegExp(patternOf('\\^$.*+?()[]{}|/-#&"'), 'u')).not.toThrow();
  });
  it('keeps places right after letters whose small form is longer, and after emoji', () => {
    expect(findAll('İİ word', 'WORD')).toEqual([{ from: 3, to: 7 }]);
    expect(findAll('😀 word', 'word')).toEqual([{ from: 3, to: 7 }]);
  });
  it('does not overlap, and finds nothing for an empty box', () => {
    expect(findAll('aaaa', 'aa')).toHaveLength(2);
    expect(findAll(text, '')).toEqual([]);
  });
});

describe('moving', () => {
  it('starts at the first match from a place, and wraps', () => {
    expect(matchFrom(all, 0)).toBe(0);
    expect(matchFrom(all, 1)).toBe(1);
    expect(matchFrom(all, 29)).toBe(0);
    expect(matchFrom([], 0)).toBe(-1);
  });
  it('goes to the next and the one before, wrapping around', () => {
    expect([0, 1, 2].map((i) => step(all, all[i]!, 1))).toEqual([1, 2, 0]);
    expect([0, 1, 2].map((i) => step(all, all[i]!, -1))).toEqual([2, 0, 1]);
    expect(step([], { from: 0, to: 0 }, 1)).toBe(-1);
  });
  it('goes on from a cursor that is not on a match', () => {
    expect(step(all, { from: 10, to: 10 }, 1)).toBe(1);
    expect(step(all, { from: 10, to: 10 }, -1)).toBe(0);
    expect(step(all, { from: 40, to: 40 }, -1)).toBe(2);
    expect(step(all, { from: 40, to: 40 }, 1)).toBe(0);
    expect(step(all, { from: 28, to: 28 }, 1)).toBe(2);
  });
  it('knows when the selection is a match', () => {
    expect(matchAt(all, 19, 26)).toBe(1);
    expect(matchAt(all, 19, 25)).toBe(-1);
    expect(matchAt([], 0, 0)).toBe(-1);
  });
});

describe('the count', () => {
  it('says which match you are on', () => {
    expect(countText('', 0, -1)).toBe('');
    expect(countText('x', 0, -1)).toBe('No matches');
    expect(countText('x', 4, 1)).toBe('2 of 4');
    expect(countText('x', 4, -1)).toBe('4 matches');
    expect(countText('x', 1, -1)).toBe('1 match');
  });
});

it('starts with selected words, not with several lines', () => {
  expect(wordsOf('trip planner')).toBe('trip planner');
  expect(wordsOf('one\ntwo')).toBe('');
  expect(wordsOf('  ')).toBe('');
});
