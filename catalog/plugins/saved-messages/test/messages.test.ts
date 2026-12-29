import { describe, expect, it } from 'vitest';
import { match, queryOf } from '../src/match';
import { add, edit, move, readMessages, remove, salvage, type Message } from '../src/messages';
import { Store } from '../src/store';

const ALL: Message[] = [
  { id: 'a', name: 'Merge', text: 'merge {it}' },
  { id: 'b', name: 'Summary', text: 'sum' },
  { id: 'c', name: 'Commit and merge', text: 'commit' },
];
const names = (all: readonly Message[]) => all.map((m) => m.name);

/** A data file on disk, read as the app does it: null for one that is no JSON. */
function disk(text: string | null) {
  const file = { text, kept: null as string | null };
  const store = new Store({
    load: async () => { try { return JSON.parse(file.text!); } catch { return null; } },
    save: async (data) => void (file.text = JSON.stringify(data)),
    raw: async () => file.text,
    keep: async (raw) => void (file.kept = raw),
  });
  return { file, store };
}

describe('the messages', () => {
  it('adds, edits, moves and deletes', () => {
    expect(names(add(ALL, { name: ' New ', text: 't' }))).toEqual(['Merge', 'Summary', 'Commit and merge', 'New']);
    expect(edit(ALL, 'b', { name: 'Sum', text: 'x' })[1]).toEqual({ id: 'b', name: 'Sum', text: 'x' });
    expect(names(move(ALL, 'c', -1))).toEqual(['Merge', 'Commit and merge', 'Summary']);
    expect(move(ALL, 'a', -1)).toBe(ALL);
    expect(names(remove(ALL, 'a'))).toEqual(['Summary', 'Commit and merge']);
  });
  it('keeps what can be read of damaged data', () => {
    const read = readMessages({ messages: [ALL[0], null, 7, { text: 'no name\nmore' }, { id: 'a', name: 'twice', text: 'x' }, {}] });
    expect(names(read)).toEqual(['Merge', 'no name', 'twice']);
    expect(new Set(read.map((m) => m.id)).size).toBe(3);
    expect(readMessages('nonsense')).toEqual([]);
    expect(names(salvage(JSON.stringify({ messages: ALL }).slice(0, -20)))).toEqual(['Merge', 'Summary']);
  });
  it('copies a file that is no JSON aside before writing over it', async () => {
    const broken = `${JSON.stringify({ messages: ALL })}oops`;
    const { file, store } = disk(broken);
    await store.load();
    expect(names(store.messages)).toEqual(names(ALL));
    expect(file.text).toBe(broken);
    await store.change((all) => remove(all, 'a'));
    expect(file.kept).toBe(broken);
    expect(names(JSON.parse(file.text!).messages)).toEqual(['Summary', 'Commit and merge']);
  });
  it('changes what is on disk now, and starts with none', async () => {
    const { file, store } = disk(null);
    await store.load();
    expect(store.messages).toEqual([]);
    file.text = JSON.stringify({ messages: ALL });
    await store.change((all) => add(all, { name: 'New', text: 't' }, 'n'));
    expect(store.messages.length).toBe(4);
    expect(file.kept).toBeNull();
  });
});

describe('the match', () => {
  it('asks only with ; first on one line', () => {
    expect([queryOf(';'), queryOf(';me'), queryOf('a;'), queryOf(';a\nb'), queryOf('')]).toEqual(['', 'me', null, null, null]);
  });
  it('puts names that start with it first, then names that contain it', () => {
    expect(names(match(ALL, 'me'))).toEqual(['Merge', 'Commit and merge']);
    expect(names(match(ALL, 'M'))).toEqual(['Merge', 'Summary', 'Commit and merge']);
    expect(match(ALL, 'zz')).toEqual([]);
  });
});
