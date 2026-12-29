import { describe, expect, it } from 'vitest';
import { BaseFile } from '../src/file/base-file';
import { narrow, notesModel } from '../src/model';
import { Stale } from '../src/store/rows';
import { Session } from '../src/view/session';
import { fakeApp } from './obsidian';

const app = () => fakeApp({
  'Trips/Lisbon.md': '---\nstatus: open\nprice: 12\nkinds:\n  - a\n  - b\nmeta:\n  x: 1\n---\n# Lisbon\n\nText with #place and --- lines.\n',
  'Trips/Oslo.md': '---\nstatus: done\nprice: 9\n---\n#place\n',
  'Trips/Rome.md': '#place\n',
  'Other.md': '---\nstatus: open\n---\n',
});
const SOURCE = 'filters: file.hasTag("place")\nviews:\n  - type: table\n    name: T\n    order: [file.name, status, price, kinds, meta]\n';
const query = { search: '', sort: [], after: [], size: 200 };
const open = (a = app(), source = SOURCE) => ({ a, m: notesModel(a as any, new BaseFile(source), undefined) });

describe('a base over notes', () => {
  it('has the notes its filters name, and the type of each property', async () => {
    const { m } = open();
    const page = await m.store.read({ ...query, sort: [{ column: 'note.price', dir: 'asc' }] });
    expect(page.rows.map((r) => r.id)).toEqual(['Trips/Oslo.md', 'Trips/Lisbon.md', 'Trips/Rome.md']);
    expect(page).toMatchObject({ matching: 3, all: 3, more: false });
    expect(m.columns.map((c) => [c.name, c.type, c.editable])).toEqual([['Name', 'text', false], ['status', 'choice', true], ['price', 'number', true], ['kinds', 'list', true], ['meta', 'object', false]]);
    expect(narrow(m.shown).map((c) => c.name)).toEqual(['Name', 'status']);
    expect((await m.store.read({ ...query, search: 'lisb' })).rows).toHaveLength(1);
  });

  it('writes one property, and leaves the text and the others as they were', async () => {
    const { a, m } = open();
    const row = (await m.store.read(query)).rows[0]!;
    const f = a.files.get('Trips/Lisbon.md')!;
    const before = f.text;
    const next = await m.store.set(row, m.columns[1]!, 'done');
    expect(next.values['note.status']).toBe('done');
    expect(f.text).toBe(before.replace('status: open', 'status: done'));
  });

  it('refuses an edit when the note changed, and does not write it', async () => {
    const { a, m } = open();
    const row = (await m.store.read(query)).rows[0]!;
    const f = a.files.get('Trips/Lisbon.md')!;
    f.text = f.text.replace('status: open', 'status: waiting');
    const before = f.text;
    const e = await m.store.set(row, m.columns[1]!, 'done').catch((x) => x);
    expect(e).toBeInstanceOf(Stale);
    expect(e.now.values['note.status']).toBe('waiting');
    expect(f.text).toBe(before);
  });

  it('makes a new note that the base shows', async () => {
    const { a, m } = open(app(), 'filters:\n  and:\n    - file.hasTag("place")\n    - file.inFolder("Trips")\n    - status == "open"\n');
    await m.store.add({ 'file.name': 'New: place?' });
    await m.store.add({ 'file.name': 'New place' });
    expect([...a.files.keys()].slice(-2)).toEqual(['Trips/New place.md', 'Trips/New place 2.md']);
    await Promise.resolve();
    expect((await m.store.read(query)).rows.map((r) => r.id)).toContain('Trips/New place.md');
  });

  it('makes a board of a column that has a status', () => {
    const { a } = open();
    const m = notesModel(a as any, new BaseFile(SOURCE), 'board');
    expect(m.view).toMatchObject({ at: null, kind: 'board', group: { column: 'note.status' } });
    expect(m.columns.find((c) => c.id === 'note.status')!.options).toEqual(['done', 'open']);
  });
});

describe('edits on their way', () => {
  it('go one at a time, show at once, and go back when refused', async () => {
    const { a, m } = open();
    const refused: Stale[] = [];
    const s = new Session(m.store, { changed: () => {}, stale: (_, e) => refused.push(e), failed: (e) => { throw new Error(e); } });
    await s.read({ search: '', sort: [] });
    const status = m.columns[1]!;
    const first = s.edit('Trips/Lisbon.md', status, 'x');
    const second = s.edit('Trips/Lisbon.md', status, 'y');
    expect(s.shown()[0]!.values['note.status']).toBe('y');
    await Promise.all([first, second]);
    expect(refused).toEqual([]);
    const f = a.files.get('Trips/Lisbon.md')!;
    expect(f.text).toContain('status: y');
    f.text = f.text.replace('status: y', 'status: z');
    await s.edit('Trips/Lisbon.md', status, 'mine');
    expect(refused[0]).toMatchObject({ mine: 'mine' });
    expect(s.shown()[0]!.values['note.status']).toBe('z');
  });
});
