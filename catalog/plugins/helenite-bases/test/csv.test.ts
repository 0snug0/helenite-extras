import { describe, expect, it } from 'vitest';
import { guessType, parseCsv, planCsv, toCsv } from '../src/csv';
import { newId } from '../src/file/base-file';
import { parseTyped, type Column, type Row } from '../src/store/rows';
import { Cloud } from '../src/store/cloudflare';
import { D1Store } from '../src/store/d1';
import type { Cache, Kept } from '../src/store/cache';
import { Session } from '../src/view/session';
import { fakeCloudflare, sqliteRun } from './fake-d1';

const id = () => newId('c');

describe('CSV', () => {
  it('reads quotes, commas and line breaks inside a cell, with either line ending', () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, ""y""","line 1\r\nline 2"\r\n\r\n,z')).toEqual([['a', 'b'], ['x, "y"', 'line 1\r\nline 2'], ['', 'z']]);
    expect(parseCsv('a;b\n"1;2";3\n')).toEqual([['a', 'b'], ['1;2', '3']]);
    expect(parseCsv('size 5" x 3,b\n5" x,6')).toEqual([['size 5" x 3', 'b'], ['5" x', '6']]);
    expect(() => parseCsv('a\n"open')).toThrow('never closed');
  });

  it('plans what is written: columns by name, new ones with a type, and nothing lost', () => {
    const have: Column[] = [{ id: id(), name: 'City', type: 'text', editable: true }, { id: id(), name: 'Visits', type: 'number', editable: true }];
    const p = planCsv(parseCsv('city,visits,Zip,Day,Open,\nLisbon,"1,200",0101,2026-05-01,true,x\nOslo,many,0202,,FALSE\n'), have, id);
    expect(p.added.map((c) => [c.name, c.type])).toEqual([['Zip', 'text'], ['Day', 'date'], ['Open', 'checkbox'], ['Column 6', 'text']]);
    expect(p.columns.slice(0, 2)).toEqual(have);
    expect(p.rows[0]).toMatchObject({ [have[0]!.id]: 'Lisbon', [have[1]!.id]: 1200, [p.added[0]!.id]: '0101', [p.added[2]!.id]: true });
    expect(p.rows[1]).toMatchObject({ [have[1]!.id]: 'many', [p.added[2]!.id]: false });
    expect(() => planCsv(parseCsv('a,b\n'), [], id)).toThrow('no rows');
    expect(guessType(['12345678901234567'])).toBe('text');
  });

  it('goes out and comes back the same, 5,000 rows of it', () => {
    const columns: Column[] = [{ id: 'a', name: 'Name, "long"', type: 'text', editable: true }, { id: 'n', name: 'N', type: 'number', editable: true }, { id: 'y', name: 'Y', type: 'checkbox', editable: true }];
    const rows: Row[] = Array.from({ length: 5000 }, (_, i) => ({ id: String(i), version: 1, values: { a: `line ${i}\n"two", ok `, n: i / 4, y: i % 2 === 0 } }));
    const p = planCsv(parseCsv(toCsv(columns, rows)), columns, id);
    expect(p.added).toEqual([]);
    expect(p.rows).toEqual(rows.map((r) => r.values));
  });

  it('reads what is typed in a cell', () => {
    const c = (type: Column['type']): Column => ({ id: 'x', name: 'Price', type, editable: true });
    expect(parseTyped('1,200.5', c('number'))).toBe(1200.5);
    expect(() => parseTyped('ten', c('number'))).toThrow('Price takes a number.');
    expect(parseTyped('a, b,', c('list'))).toEqual(['a', 'b']);
    expect(parseTyped(' ', c('text'))).toBeNull();
    expect(parseTyped('12', c('text'), 9)).toBe(12);
    expect(parseTyped('12', c('text'), 'x')).toBe('12');
  });
});

describe('while Cloudflare is not reached', () => {
  it('shows the last rows, to read only, with their time', async () => {
    const kept = new Map<string, Kept>();
    const cache: Cache = { get: async (t) => kept.get(t) ?? null, put: async (t, k) => void kept.set(t, k), remove: async (t) => void kept.delete(t) };
    const fake = fakeCloudflare(sqliteRun());
    const columns: Column[] = [{ id: id(), name: 'City', type: 'text', editable: true }];
    const table = newId('b');
    const make = () => new Session(new D1Store(new Cloud(fake.send, async () => {}), { table, columns: () => columns }), { changed: () => {}, stale: () => {}, failed: () => {} }, { columns: () => columns, cache, table });
    const a = make();
    await (a.store as D1Store).create();
    await a.read({ search: '', sort: [] });
    await a.add({ [columns[0]!.id]: 'Lisbon' });
    await a.add({ [columns[0]!.id]: 'Oslo' });
    expect(JSON.stringify([...kept])).not.toMatch(/TOKEN|Bearer/);
    fake.fail = () => {
      throw new Error('offline');
    };
    const b = make();
    await b.read({ search: 'lis', sort: [] });
    expect(b.rows.map((r) => r.values[columns[0]!.id])).toEqual(['Lisbon']);
    expect(b.trouble?.kind).toBe('offline');
    expect(b.keptAt).toBeGreaterThan(0);
    fake.fail = null;
    await b.read({ search: '', sort: [] });
    expect([b.keptAt, b.trouble, b.rows.length]).toEqual([null, null, 2]);
  });
});
