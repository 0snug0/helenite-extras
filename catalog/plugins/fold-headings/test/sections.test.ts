import { describe, expect, it } from 'vitest';
import { hasTitle, headings, hidden, hiders, isEmpty, keys, match, type Block } from '../src/sections';

const p = null;
const shown = (blocks: Block[], ...folded: number[]): string => hidden(blocks, new Set(folded)).map((h) => (h ? '.' : 'X')).join('');

describe('hidden', () => {
  it('hides all up to the next heading of the same or a higher level', () => {
    expect(shown([1, p, 2, p, 3, p, 2, p, 1, p], 2)).toBe('XXX...XXXX');
    expect(shown([3, p, 2, p], 0)).toBe('X.XX');
  });
  it('takes one fold inside another', () => {
    const blocks: Block[] = [2, p, 3, p, 3, p, 2, p];
    expect(shown(blocks, 0, 2)).toBe('X.....XX');
    expect(shown(blocks, 2)).toBe('XXX.XXXX');
  });
  it('takes skipped levels', () => {
    expect(shown([1, p, 4, p, 3, p, 2, p], 2)).toBe('XXX.XXXX');
    expect(shown([1, p, 4, p, 3, p, 2, p], 4)).toBe('XXXXX.XX');
  });
  it('keeps footnotes, which belong to the whole note', () => {
    expect(shown([1, p, 2, p, 0], 0)).toBe('X...X');
  });
  it('hides nothing in a note without headings', () => {
    expect(shown([p, p])).toBe('XX');
  });
});

describe('isEmpty', () => {
  it('is for a heading with nothing before the next of its level or above', () => {
    const blocks: Block[] = [1, 2, 2, p, 3, 0];
    expect(blocks.flatMap((b, i) => (b && isEmpty(blocks, i) ? [i] : []))).toEqual([1, 4]);
    expect(isEmpty([2], 0)).toBe(true);
  });
});

describe('hiders', () => {
  it('names every fold over a block, and not its own', () => {
    const blocks: Block[] = [1, p, 2, p, 3, p, 2, p];
    expect(hiders(blocks, new Set([0, 2, 4, 6]), 5)).toEqual([4, 2, 0]);
    expect(hiders(blocks, new Set([0, 2, 4]), 4)).toEqual([2, 0]);
    expect(hiders(blocks, new Set([2, 4]), 7)).toEqual([]);
  });
});

describe('hasTitle', () => {
  it('is a first heading above all others', () => {
    expect(hasTitle([1, 2, 3, 2])).toBe(true);
    expect(hasTitle([1, 2, 1])).toBe(false);
    expect(hasTitle([3, 2])).toBe(false);
    expect(hasTitle([2])).toBe(true);
    expect(hasTitle([])).toBe(false);
  });
});

describe('headings', () => {
  const read = (note: string) => headings(note.split('\n')).map((h) => `${h.level} ${h.text} ${h.line}-${h.last}-${h.end}`);

  it('says where each section ends, without the blank lines after it', () => {
    expect(read('# A\n\ntext\n\n## B\nb\n\n\n## C ##\n\n# D\n')).toEqual(['1 A 0-0-8', '2 B 4-4-5', '2 C 8-8-8', '1 D 10-10-10']);
  });
  it('skips what is not a heading', () => {
    expect(read('---\n# yaml\n---\n```\n# code\n````js\n```\n~~~\n# code\n```\n~~~\n#tag\n    # code\n$$\n# math\n$$\n%%\n# note\n%%\n<!--\n# html\n-->\n> # quote\n- item\n  # in item\n\n# Real')).toEqual(['1 Real 26-26-26']);
  });
  it('takes a code block in a list, and one that never closes', () => {
    expect(read('- a\n  ```\n# no\n  ```\n## Yes\n```\n## no')).toEqual(['2 Yes 4-4-6']);
  });
  it('takes a heading underlined with === or ---', () => {
    expect(read('Title\nof two\n===\ntext\n\n---\nPart\n--\nx')).toEqual(['1 Title of two 0-2-8', '2 Part 6-7-8']);
    expect(read('- item\n---\n\n| a |\n---\n')).toEqual([]);
  });
});

describe('keys and match', () => {
  it('counts headings of one name', () => {
    const list = [{ level: 2, text: 'Notes' }, { level: 3, text: 'Notes' }, { level: 2, text: 'Notes' }];
    expect(new Set(keys(list)).size).toBe(3);
    expect(match(list, [{ level: 2, text: 'Other' }, list[0]!, list[2]!])).toEqual([-1, 0, 2]);
  });
});
