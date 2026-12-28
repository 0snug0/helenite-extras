// The `api` an app gets online, over notes kept in memory.
import { beforeEach, describe, expect, it } from 'vitest';
import { patternSource } from '../src/paths';
import { onlineApi, patchFrontmatter } from '../src/web/api';
import type { WebDb } from '../src/web/db';

let notes: Map<string, string>;
let api: any;
beforeEach(() => {
  notes = new Map([['Chores/a.md', '---\ndone: false # later\nwho: ana\n---\nbody\n---\nmore'], ['Chores/b.md', 'plain']]);
  const kept: Record<string, unknown> = {};
  const db = {
    notes: async () => [...notes].map(([path, text]) => ({ path, text, mtime: 1 })),
    change: async (p: string, fn: (t: string | null) => string | Promise<string>) => void notes.set(p, await fn(notes.get(p) ?? null)),
    stored: async () => kept,
    store: async (k: string, v: unknown) => void (kept[k] = v),
    unstore: async (k: string) => void delete kept[k],
  } as unknown as WebDb;
  const win = { location: { pathname: '/', search: '', hash: '', href: 'https://a.example/' }, addEventListener() {}, history: { state: null, replaceState() {}, pushState() {} }, document: { addEventListener() {} } } as unknown as Window;
  api = onlineApi({ win, app: 'a', config: { name: 'A', settings: {}, read: patternSource(['Chores/**']), write: patternSource(['Chores/**', 'Inbox/*.md']) }, db, icons: async () => ({}) });
});

describe('notes', () => {
  it('reads, lists and queries as the desktop does', async () => {
    expect(await api.vault.read('./Chores/b.md')).toBe('plain');
    expect(await api.vault.list('Chores/**')).toEqual(['Chores/a.md', 'Chores/b.md']);
    expect((await api.notes.query({ from: 'Chores/*.md', where: { who: 'ana' } })).map((n: any) => [n.basename, n.frontmatter])).toEqual([['a', { done: false, who: 'ana' }]]);
    await expect(api.vault.read('Chores/none.md')).rejects.toThrow('does not exist');
    expect(await api.vault.read('Chores/none.md', { version: true })).toEqual({ text: null, version: null });
  });

  it.each(['Private/x.md', 'Chores/../Private/x.md', '../x.md', 'Chores/x.json', '.helenite/x.md'])('refuses %s', async (p) => {
    await expect(api.vault.read(p)).rejects.toMatchObject({ code: 'denied' });
    await expect(api.vault.write(p, 'x')).rejects.toMatchObject({ code: 'denied' });
    expect(notes.size).toBe(2);
  });

  it('refuses a write over a newer text', async () => {
    const { version } = await api.vault.read('Chores/b.md', { version: true });
    await api.vault.write('Chores/b.md', 'mine', { ifVersion: version });
    await expect(api.vault.write('Chores/b.md', 'late', { ifVersion: version })).rejects.toMatchObject({ code: 'conflict' });
    await expect(api.vault.write('Chores/b.md', 'x', { ifVersion: null })).rejects.toMatchObject({ code: 'conflict' });
    expect(notes.get('Chores/b.md')).toBe('mine');
  });

  it('changes one property and keeps the rest', async () => {
    expect(await api.notes.update('Chores/a.md', { done: true, who: null })).toEqual({ done: true });
    expect(notes.get('Chores/a.md')).toBe('---\ndone: true # later\n---\nbody\n---\nmore');
    expect(patchFrontmatter('text', { a: 1 })).toBe('---\na: 1\n---\ntext');
    expect(patchFrontmatter('---\n---\ntext', { a: 1 })).toBe('---\na: 1\n---\ntext');
    expect(() => patchFrontmatter('---\na: [\n---\ntext', { a: 1 })).toThrow('not valid YAML');
  });
});

it('keeps saved data', async () => {
  expect(await api.store.get('k')).toBe(null);
  await api.store.set('k', { n: 1 });
  expect(await api.store.all()).toEqual({ k: { n: 1 } });
  await api.store.delete('k');
  expect(await api.store.get('k')).toBe(null);
});
