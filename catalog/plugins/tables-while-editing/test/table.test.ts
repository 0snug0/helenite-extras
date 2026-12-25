import { Text } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { cellsOf, drawable, EMPTY, findTables, placeOf } from '../src/table';

const texts = (row: string): string[] => cellsOf(row).map((c) => row.slice(c.from, c.to));

/** Marks rows as the editor does: from a line with a pipe over a dash row, to the first line without a pipe. Not in code. */
function tables(...lines: string[]): string[] {
  const doc = Text.of(lines);
  const rows = [-1];
  let row = -1;
  let code = false;
  for (const [i, line] of lines.entries()) {
    if (line.startsWith('```')) code = !code;
    const head = row < 0 && line.includes('|') && /^[\s|:-]*-[\s|:-]*$/.test(lines[i + 1] ?? '') && lines[i + 1]!.includes('|');
    row = !code && line.includes('|') && (row >= 0 || head) ? row + 1 : -1;
    rows.push(row);
  }
  return findTables(doc, (n) => rows[n] ?? -1).map((t) => {
    expect(doc.sliceString(t.from, t.to)).toBe(t.text);
    return t.text;
  });
}

describe('cells of a row', () => {
  it('are between the pipes, without the spaces', () => {
    expect(texts('| a |  b c | d |')).toEqual(['a', 'b c', 'd']);
    expect(texts('a | b')).toEqual(['a', 'b']);
    expect(texts('  | a | b |  ')).toEqual(['a', 'b']);
  });
  it('keep an escaped pipe, also in code, and split at one in code without it', () => {
    expect(texts('| a \\| b | `x \\| y` | [[n\\|m]] |')).toEqual(['a \\| b', '`x \\| y`', '[[n\\|m]]']);
    expect(texts('| `x | y` |')).toEqual(['`x', 'y`']);
    expect(texts('| a \\\\| b |')).toEqual(['a \\\\', 'b']);
  });
  it('can be empty', () => {
    expect(cellsOf('| a |  | c |').map((c) => c.from)).toEqual([2, 6, 9]);
    expect(cellsOf('||a|')).toEqual([{ from: 1, to: 1 }, { from: 2, to: 3 }]);
    expect(cellsOf('')).toEqual([]);
  });
});

describe('finding tables', () => {
  const t = ['| a | b |', '| - | - |', '| 1 | 2 |'];
  it('finds two in a row, and one at the end of the note', () => {
    expect(tables(...t, '', ...t)).toEqual([t.join('\n'), t.join('\n')]);
    expect(tables('text', '', t[0]!, t[1]!)).toEqual([`${t[0]}\n${t[1]}`]);
  });
  it('leaves one without its dash row, or with another number of columns there', () => {
    expect(tables(t[0]!, t[2]!)).toEqual([]);
    expect(tables(t[0]!)).toEqual([]);
    expect(tables(t[0]!, '| - |', t[2]!)).toEqual([]);
  });
  it('leaves code', () => {
    expect(tables('```', ...t, '```')).toEqual([]);
    expect(tables('text', '', ...t.map((l) => `    ${l}`))).toEqual([]);
    expect(tables('- item', '', ...t.map((l) => `    ${l}`))).toHaveLength(1);
  });
  it('ends at a list or quote right below, and leaves a list item that looks like a head', () => {
    expect(tables(...t, '- [[a|b]]')).toEqual([t.join('\n')]);
    expect(tables('- a | b', '--- | ---')).toEqual([]);
  });
});

describe('what is drawn', () => {
  it('has every cell of every row', () => {
    expect(drawable('a | b | c\n:-- | --- | --:\n1 |  | 3\n1')).toBe(`| a | b | c |\n| :-- | --- | --: |\n| 1 | ${EMPTY} | 3 |\n| 1 | ${EMPTY} | ${EMPTY} |`);
  });
});

describe('the place of a drawn cell', () => {
  const at = (text: string, row: number, col: number): string => {
    const i = placeOf(text, row, col);
    return `${text.slice(0, i)}^${text.slice(i)}`.split('\n').find((l) => l.includes('^'))!;
  };
  const text = '| a | b |\n| - | - |\n| x \\| y |  |\n| 1 |\nn | `m \\| k`';
  it('is the end of its text, past the dash row', () => {
    expect(at(text, 0, 1)).toBe('| a | b^ |');
    expect(at(text, 1, 0)).toBe('| x \\| y^ |  |');
    expect(at(text, 3, 0)).toBe('n^ | `m \\| k`');
    expect(at(text, 3, 1)).toBe('n | `m \\| k`^');
  });
  it('is inside an empty cell, and at the end of a row that lacks it', () => {
    expect(at(text, 1, 1)).toBe('| x \\| y | ^ |');
    expect(at(text, 2, 1)).toBe('| 1 |^');
  });
});
