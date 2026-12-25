import { describe, expect, it } from 'vitest';
import { fromFolder, written } from '../src/path';
import { entries, MOST, rank } from '../src/rank';
import { folderOf } from '../src/session';
import { mentionAt } from '../src/word';

/** `|` is the cursor. */
const at = (text: string) => mentionAt(text.replace('|', ''), text.indexOf('|'));

describe('the @ word at the cursor', () => {
  it('is found at the start and after a space', () => {
    expect(at('@|')).toEqual({ from: 0, to: 1, query: '' });
    expect(at('look at @lake|')).toEqual({ from: 8, to: 13, query: 'lake' });
    expect(at('look\t@src/ma|')?.query).toBe('src/ma');
  });
  it('is not found in an email address, after a space or outside the word', () => {
    expect(at('eric@lake|')).toBeNull();
    expect(at('(@lake|')).toBeNull();
    expect(at('@lake |')).toBeNull();
    expect(at('|@lake')).toBeNull();
    expect(at('lake|')).toBeNull();
  });
  it('takes in the rest of the word, without what ends it', () => {
    expect(at('see @la|ke.md, then')).toEqual({ from: 4, to: 12, query: 'lake.md' });
    expect(at('see @lake|. Then')).toEqual({ from: 4, to: 9, query: 'lake' });
    expect(at('see @lake|, then')?.to).toBe(9);
  });
});

const names = (q: string, files: string[], folders: string[] = [], recent: string[] = []) => rank(entries(files, folders, recent), q).map((e) => e.path);

describe('the order of the list', () => {
  const files = ['Trips/2026/Weekend at the lake.md', 'Trips/2026/House/Lake house rules.md', 'src/maps/lake-map.ts', 'lakes/deep/notes.md', 'other.md'];
  it('puts names that start with it first, then names that hold it, then folders', () => {
    expect(names('lake', files, ['Pictures/lake', 'lakes'])).toEqual([
      'lakes/', 'Pictures/lake/', 'src/maps/lake-map.ts', 'Trips/2026/House/Lake house rules.md', 'Trips/2026/Weekend at the lake.md', 'lakes/deep/notes.md',
    ]);
  });
  it('puts recent files first within each', () => {
    expect(names('lake', files, ['lakes'], ['Trips/2026/Weekend at the lake.md', 'Trips/2026/House/Lake house rules.md'])).toEqual([
      'Trips/2026/House/Lake house rules.md', 'lakes/', 'src/maps/lake-map.ts', 'Trips/2026/Weekend at the lake.md', 'lakes/deep/notes.md',
    ]);
  });
  it('lists the files opened last when nothing is typed, without those that are gone', () => {
    expect(names('', files, ['lakes'], ['other.md', 'gone.md', 'src/maps/lake-map.ts'])).toEqual(['other.md', 'src/maps/lake-map.ts']);
    expect(names('', files)).toEqual([]);
  });
  it('matches a path, and a name in the other Unicode form', () => {
    expect(names('SRC/maps/la', files)).toEqual(['src/maps/lake-map.ts']);
    expect(names('café', ['Cafe\u0301.md'])).toEqual(['Cafe\u0301.md']);
    expect(names('zebra', files)).toEqual([]);
  });
  it('shows 20 at most, and is quick with 5,000 files', () => {
    const many = Array.from({ length: 5000 }, (_, i) => `Folder ${i % 90}/Sub ${i % 7}/Note number ${i}.md`);
    const start = performance.now();
    const all = entries(many, [], many.slice(0, 10));
    const read = performance.now() - start;
    for (const q of ['n', 'note', 'folder', 'number 49', '']) expect(rank(all, q).length).toBeLessThanOrEqual(MOST);
    const each = (performance.now() - start - read) / 5;
    console.log(`5,000 files: read in ${read.toFixed(1)} ms, ${each.toFixed(1)} ms a keystroke`);
    expect(read).toBeLessThan(200);
    expect(each).toBeLessThan(100);
  });
});

describe('what is written', () => {
  it('is the path from the folder the session works in', () => {
    expect(fromFolder('src/a.ts', '', '/v')).toBe('src/a.ts');
    expect(fromFolder('app/src/a.ts', 'app', '/v')).toBe('src/a.ts');
    expect(fromFolder('apple/a.ts', 'app', '/v')).toBe('/v/apple/a.ts');
    expect(fromFolder('app/', 'app', '/v/')).toBe('/v/app/');
  });
  it('is in quotes when the name has a space, or a mark that would end it', () => {
    expect(written('src/lake-map.ts')).toBe('@src/lake-map.ts');
    expect(written('Reisen/Zürich.md')).toBe('@Reisen/Zürich.md');
    expect(written('Trips/Lake house.md')).toBe('@"Trips/Lake house.md"');
    expect(written('a(1).md')).toBe('@"a(1).md"');
  });
  it('takes the folder from the chat, or from the New session box', () => {
    const view = (type: string, state: object, more: object = {}) => ({ getViewType: () => type, getState: () => state, ...more }) as never;
    expect(folderOf(undefined)).toBe('');
    expect(folderOf(view('chat', { folder: 'app' }))).toBe('app');
    expect(folderOf(view('chat', { folder: '.' }))).toBe('');
    const plugin = { folders: { last: () => 'last' } };
    expect(folderOf(view('helenite-new-session', {}, { plugin }))).toBe('last');
    expect(folderOf(view('helenite-new-session', {}, { plugin, folder: 'chosen' }))).toBe('chosen');
    expect(folderOf(view('other', {}, { plugin }))).toBe('');
  });
});
