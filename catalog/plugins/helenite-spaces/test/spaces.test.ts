import { describe, expect, it } from 'vitest';
import { addSpace, editSpace, followRename, moveSpace, newId, readSaved, removeSpace, stepFrom, toggleFolder, type Space } from '../src/spaces';

const space = (id: string, over: Partial<Space> = {}): Space => ({ id, name: id.toUpperCase(), icon: 'folder', kind: 'folder', source: `F/${id}`, ...over });
const saved = (...ids: string[]) => readSaved({ spaces: ids.map((id) => space(id)) });
const ids = (s: { spaces: readonly Space[] }) => s.spaces.map((x) => x.id).join('');

describe('the saved spaces', () => {
  it('reads nothing as no spaces', () => {
    for (const raw of [null, undefined, 3, [], { spaces: 'x' }]) expect(readSaved(raw)).toEqual({ spaces: [], open: {}, shown: false });
  });

  it('keeps a kind it does not know, and the parts that came with it', () => {
    const later = { ...space('a', { kind: 'calendar', source: 'x' }), colour: 'red' };
    const read = readSaved({ spaces: [later], shown: true });
    expect(read.spaces).toEqual([later]);
    expect(moveSpace(addSpace(read, space('b')), 'a', 1).spaces[1]).toEqual(later);
  });

  it('leaves out what has no id of its own, and open folders of no space', () => {
    expect(ids(readSaved({ spaces: [space('a'), space('a'), { name: 'x' }, null] }))).toBe('a');
    expect(readSaved({ spaces: [space('a')], open: { a: ['F/a/x', 3], b: ['y'] } }).open).toEqual({ a: ['F/a/x'] });
  });

  it('adds, edits, moves and deletes', () => {
    const s = saved('a', 'b', 'c');
    expect(ids(addSpace(s, space('d')))).toBe('abcd');
    expect(ids(moveSpace(s, 'a', 1))).toBe('bac');
    expect(ids(moveSpace(s, 'c', -1))).toBe('acb');
    expect(moveSpace(s, 'a', -1)).toBe(s);
    expect(moveSpace(s, 'gone', 1)).toBe(s);
    expect(editSpace(s, 'b', { name: 'New', icon: 'map', kind: 'tickets', source: '' }).spaces[1]).toEqual({ id: 'b', name: 'New', icon: 'map', kind: 'tickets', source: '' });
    const open = toggleFolder(s, 'b', 'F/b/x');
    expect(removeSpace(open, 'b')).toEqual({ ...saved('a', 'c') });
  });

  it('forgets the open folders only when the folder is another one', () => {
    const open = toggleFolder(saved('a'), 'a', 'F/a/x');
    expect(editSpace(open, 'a', { ...space('a'), name: 'Z' }).open).toEqual({ a: ['F/a/x'] });
    expect(editSpace(open, 'a', { ...space('a'), source: 'G' }).open).toEqual({});
    expect(toggleFolder(open, 'a', 'F/a/x').open).toEqual({ a: [] });
  });

  it('follows a renamed folder, and what is in it', () => {
    const s = toggleFolder(saved('a', 'ab'), 'a', 'F/a/x');
    const next = followRename(s, 'F/a', 'G/new');
    expect(next.spaces.map((x) => x.source)).toEqual(['G/new', 'F/ab']);
    expect(next.open).toEqual({ a: ['G/new/x'] });
    expect(followRename(s, 'F', 'H').spaces.map((x) => x.source)).toEqual(['H/a', 'H/ab']);
    expect(followRename(s, 'Other', 'H')).toBe(s);
  });

  it('steps round the ends', () => {
    const { spaces } = saved('a', 'b', 'c');
    expect([stepFrom(spaces, 'c', 1), stepFrom(spaces, 'a', -1), stepFrom(spaces, undefined, 1), stepFrom([], 'a', 1)]).toEqual(['a', 'c', 'b', undefined]);
  });

  it('makes an id that is not taken', () => {
    expect(newId([])).toMatch(/^[a-z0-9]+$/);
  });
});
