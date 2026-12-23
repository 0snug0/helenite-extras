import { describe, expect, it } from 'vitest';
import { ALL_EXTENSIONS, facts, formatSize, kindOf, step, viewable } from '../src/kinds';

describe('kinds', () => {
  it('knows every kind the design lists, whatever the case', () => {
    expect(kindOf('PNG')).toBe('image');
    expect(kindOf('m4v')).toBe('video');
    expect(kindOf('flac')).toBe('audio');
    expect(kindOf('pdf')).toBeNull();
    for (const e of ALL_EXTENSIONS) expect(kindOf(e)).not.toBeNull();
  });

  it('lists a folder\'s viewable files in name order, numbers by value', () => {
    const entries = [{ name: 'b10.png', extension: 'png' }, { name: 'note.md', extension: 'md' }, { name: 'sub' }, { name: 'b2.mp4', extension: 'mp4' }, { name: 'A.JPG', extension: 'JPG' }];
    expect(viewable(entries).map((f) => f.name)).toEqual(['A.JPG', 'b2.mp4', 'b10.png']);
  });

  it('goes round at both ends', () => {
    expect(step(0, -1, 3)).toBe(2);
    expect(step(2, 1, 3)).toBe(0);
  });

  it('writes the facts line', () => {
    expect(formatSize(500)).toBe('500 B');
    expect(formatSize(245760)).toBe('240 KB');
    expect(formatSize(8.1 * 1024 * 1024)).toBe('8.1 MB');
    expect(facts({ extension: 'png', width: 1600, height: 900, bytes: 245760, index: 2, count: 12 })).toEqual(['PNG', '1600 × 900', '240 KB', '3 of 12']);
    expect(facts({ extension: 'mp3', width: 0, height: 0, bytes: 10, index: 0, count: 1 })).toEqual(['MP3', '10 B']);
  });
});
