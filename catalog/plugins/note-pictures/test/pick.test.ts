import { describe, expect, it } from 'vitest';
import { fileName, picturesOf, pictureExtension } from '../src/pick';

const f = (name: string, type = '') => ({ name, type });
const data = (files: ReturnType<typeof f>[], text = '') => ({ files, getData: () => text });
const now = new Date(2026, 11, 22, 14, 30, 5);

describe('what is taken', () => {
  it('takes picture files only, several in order', () => {
    const files = [f('b.png', 'image/png'), f('notes.pdf', 'application/pdf'), f('a.JPG', 'image/jpeg'), f('c.heic', 'image/heic'), f('d.svg')];
    expect(picturesOf(data(files)).map((x) => x.name)).toEqual(['b.png', 'a.JPG', 'd.svg']);
  });

  it('takes nothing when there is text too, or nothing at all', () => {
    expect(picturesOf(data([f('a.png', 'image/png')], 'a,b'))).toEqual([]);
    expect(picturesOf(data([]))).toEqual([]);
    expect(picturesOf(null)).toEqual([]);
  });

  it('keeps an extension that agrees with the type, and mends one that does not', () => {
    expect(pictureExtension(f('a.jpeg', 'image/jpeg'))).toBe('jpeg');
    expect(pictureExtension(f('a.jpg', 'image/png'))).toBe('png');
    expect(pictureExtension(f('a.txt', 'text/plain'))).toBeNull();
  });
});

describe('the file name', () => {
  it('names a pasted picture for the moment', () => {
    expect(fileName(f('image.png', 'image/png'), 'paste', now)).toBe('Pasted image 20261222143005.png');
  });

  it('keeps a dropped name, less what a link cannot hold', () => {
    expect(fileName(f('Lake map.PNG', 'image/png'), 'drop', now)).toBe('Lake map.png');
    expect(fileName(f('.shot [2] #3|x.png', 'image/png'), 'drop', now)).toBe('shot 2 3 x.png');
    expect(fileName(f('###.gif', 'image/gif'), 'drop', now)).toBe('Pasted image 20261222143005.gif');
  });

  it('cuts a very long name to what the disk takes', () => {
    const name = fileName(f(`${'é'.repeat(300)}.png`, 'image/png'), 'drop', now);
    expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(184);
    expect(name.endsWith('é.png')).toBe(true);
  });
});
