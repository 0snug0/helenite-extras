import { describe, expect, it } from 'vitest';
import { changeBetween, contentsOf, countText, EXTENSIONS, lineNumber, MAX_BYTES, tooLarge } from '../src/files';
import { modeFor } from '../src/language';

const bytes = (s: string | number[]) => (typeof s === 'string' ? new TextEncoder().encode(s) : new Uint8Array(s)).buffer as ArrayBuffer;

describe('which files', () => {
  it('takes code, text and names with no ending', () => {
    for (const e of ['', 'ts', 'mdx', 'txt', 'csv', 'html', 'log']) expect(EXTENSIONS).toContain(e);
  });
  it('leaves notes, data files and media to their own views', () => {
    for (const e of ['md', 'json', 'yaml', 'yml', 'toml', 'xml', 'ini', 'conf', 'png', 'svg', 'mp4', 'canvas', 'pdf']) expect(EXTENSIONS).not.toContain(e);
  });
  it('names each ending once', () => expect(new Set(EXTENSIONS).size).toBe(EXTENSIONS.length));
});

describe('what can be shown', () => {
  it('reads text, with one kind of line end', () => expect(contentsOf(bytes('a\r\nb\rc'))).toEqual({ kind: 'text', text: 'a\nb\nc' }));
  it('says a file is empty', () => {
    expect(contentsOf(bytes(''))).toEqual({ kind: 'empty' });
    expect(contentsOf(bytes([0xef, 0xbb, 0xbf]))).toEqual({ kind: 'empty' });
  });
  it('says a file is not text', () => {
    expect(contentsOf(bytes([65, 0, 66]))).toEqual({ kind: 'binary' });
    expect(contentsOf(bytes([0xff, 0xfe, 0x41]))).toEqual({ kind: 'binary' });
  });
  it('stops over 2 MB', () => {
    expect(tooLarge(MAX_BYTES)).toBe(false);
    expect(tooLarge(MAX_BYTES + 1)).toBe(true);
    expect(contentsOf(new ArrayBuffer(MAX_BYTES + 1))).toEqual({ kind: 'large' });
  });
});

describe('the line a link names', () => {
  it('counts from 0 and stays inside the file', () => {
    expect(lineNumber(0, 10)).toBe(1);
    expect(lineNumber(11, 20)).toBe(12);
    expect(lineNumber(500, 20)).toBe(20);
    expect(lineNumber(-3, 20)).toBe(1);
  });
  it('is nothing without a number', () => {
    expect(lineNumber(undefined, 10)).toBeNull();
    expect(lineNumber(NaN, 10)).toBeNull();
  });
});

describe('the find count', () => {
  it('says which match of how many', () => {
    expect(countText('', 0, 0, 1000)).toBe('');
    expect(countText('x', 0, 0, 1000)).toBe('No matches');
    expect(countText('a', 2, 5, 1000)).toBe('2 of 5');
    expect(countText('a', 0, 1000, 1000)).toBe('1000+');
  });
});

describe('a rewrite', () => {
  it('changes only what differs', () => {
    expect(changeBetween('one\ntwo\nthree', 'one\n2\nthree')).toEqual({ from: 4, to: 7, insert: '2' });
    expect(changeBetween('a', 'a')).toBeNull();
    expect(changeBetween('aa', 'aaa')).toEqual({ from: 2, to: 2, insert: 'a' });
  });
});

describe('colouring', () => {
  it('goes by ending, then name, else plain', () => {
    expect(modeFor('a.TS', 'TS')).not.toBeNull();
    expect(modeFor('Dockerfile', '')).not.toBeNull();
    expect(modeFor('Makefile', '')).toBeNull();
    expect(modeFor('a.mdx', 'mdx')).toBeNull();
    expect(modeFor('x', 'constructor')).toBeNull();
  });
});
