import { describe, expect, it } from 'vitest';
import { cut, draws, parts, type Found } from '../src/cut';

// What `resolveSubpath` answers, from where the part starts and where the next one does.
const at = (data: string, mark: string) => data.indexOf(mark);
const heading = (data: string, from: string, next?: string): Found => ({
  type: 'heading',
  start: { offset: at(data, from), col: 0 },
  end: next ? { offset: at(data, next) } : null,
});
const block = (data: string, from: number, to: number): Found => ({
  type: 'block',
  start: { offset: from, col: from - (data.lastIndexOf('\n', from - 1) + 1) },
  end: { offset: to },
});

const note = '---\ntags: a\n---\n\n# Plan\nwords ^w\n\n## Decisions\n- one\n- two\n\n^list\n\n### Water\nbarrel\n\n## Later\nlast';
const meta = { frontmatterPosition: { end: { offset: at(note, '\n\n# Plan') } } };

describe('cut', () => {
  it('shows the whole note without its properties and block ids', () => {
    expect(cut(note, meta, null)).toBe('# Plan\nwords\n\n## Decisions\n- one\n- two\n\n\n### Water\nbarrel\n\n## Later\nlast');
  });

  it('shows a heading with the headings under it', () => {
    expect(cut(note, meta, heading(note, '## Decisions', '## Later'))).toBe('## Decisions\n- one\n- two\n\n\n### Water\nbarrel');
  });

  it('shows the last heading to the end', () => {
    expect(cut(note, meta, heading(note, '## Later'))).toBe('## Later\nlast');
  });

  it('shows a list block without its id', () => {
    expect(cut(note, meta, block(note, at(note, '- one'), at(note, '- two') + 5))).toBe('- one\n- two');
    const item = '- a\n    - b ^deep\n- c';
    expect(cut(item, null, block(item, at(item, '- b'), at(item, '\n- c')))).toBe('- b');
  });

  it('leaves an id that is code', () => {
    expect(cut('```\nx ^y\n```', null, null)).toBe('```\nx ^y\n```');
  });

  it('is nothing for an empty note', () => {
    expect(cut('', null, null)).toBe('');
    expect(cut('---\na: 1\n---\n\n', { frontmatterPosition: { end: { offset: 12 } } }, null)).toBe('');
  });

  it('keeps a leading rule a rule', () => {
    expect(cut('---\nx', null, null)).toBe('\n---\nx');
  });
});

describe('the embed', () => {
  it('reads the note and its part', () => {
    expect(parts('Meeting notes#Decisions|x')).toEqual({ path: 'Meeting notes', subpath: '#Decisions' });
    expect(parts('#^a')).toEqual({ path: '', subpath: '#^a' });
    expect(parts('A')).toEqual({ path: 'A', subpath: '' });
  });

  it('draws three deep, and no note already around it', () => {
    expect(draws(['Page'], 'A')).toBe(true);
    expect(draws(['Page'], 'Page')).toBe(false); // a note that embeds itself
    expect(draws(['A', 'B'], 'A')).toBe(false); // A in B in A
    expect(draws(['Page', 'A', 'B'], 'C')).toBe(true);
    expect(draws(['Page', 'A', 'B', 'C'], 'D')).toBe(false);
  });
});
