// What an online base asks of its database, run over Node's SQLite (d1.test.ts) and over Cloudflare's local D1 (d1-local.test.ts).
import { beforeEach, describe, expect, it } from 'vitest';
import { newId } from '../src/file/base-file';
import { Cloud } from '../src/store/cloudflare';
import { D1Store } from '../src/store/d1';
import { Stale, type Column, type Query } from '../src/store/rows';
import { fakeCloudflare, type Run } from './fake-d1';

export const ask = (q: Partial<Query> = {}): Query => ({ search: '', sort: [], after: [], size: 200, ...q });

export function suite(name: string, run: () => Run): void {
  describe(name, () => {
    let fake: ReturnType<typeof fakeCloudflare>;
    let columns: Column[];
    let table: string;
    let store: D1Store;
    let city: Column, visits: Column, state: Column, open: Column;
    const window2 = () => new D1Store(new Cloud(fake.send, async () => {}), { table, columns: () => columns });
    beforeEach(async () => {
      fake = fakeCloudflare(run());
      table = newId('b');
      const make = (n: string, type: Column['type'], options?: string[]): Column => ({ id: newId('c'), name: n, type, options, editable: true });
      columns = [(city = make('City', 'text')), (visits = make('Visits', 'number')), (state = make('State', 'choice', ['To do', 'Doing', "It's done"])), (open = make('Open', 'checkbox'))];
      store = window2();
      await store.create();
    });
    const names = async (q: Partial<Query> = {}) => (await store.read(ask(q))).rows.map((r) => r.values[city.id]);

    it('gives values back as they went in, whatever they say', async () => {
      const text = `Robert'); DROP TABLE ${table};-- "q"\nå 日本 {{secret:TOKEN}}`;
      const row = await store.add({ [city.id]: text, [visits.id]: 2.5, [open.id]: true });
      expect((await store.read(ask())).rows).toEqual([row]);
      expect(row.values).toEqual({ [city.id]: text, [visits.id]: 2.5, [state.id]: null, [open.id]: true });
      expect((await store.add({ [city.id]: '007' })).values[city.id]).toBe('007');
      // Nothing typed is ever in the query itself.
      expect(fake.sent.some((r) => (r.body as any)?.sql?.includes('Robert'))).toBe(false);
    });

    it('puts a new row on top, sorts with the empty ones last, and orders a choice by its values', async () => {
      for (const [c, v, s] of [['b', 10, "It's done"], ['A', 9, 'To do'], ['c', null, 'Doing'], ['d', 2, null]] as const) await store.add({ [city.id]: c, [visits.id]: v, [state.id]: s });
      expect(await names()).toEqual(['d', 'c', 'A', 'b']);
      expect(await names({ sort: [{ column: city.id, dir: 'asc' }] })).toEqual(['A', 'b', 'c', 'd']);
      expect(await names({ sort: [{ column: visits.id, dir: 'asc' }] })).toEqual(['d', 'A', 'b', 'c']);
      expect(await names({ sort: [{ column: visits.id, dir: 'desc' }] })).toEqual(['b', 'A', 'd', 'c']);
      expect(await names({ group: { column: state.id, dir: 'asc' } })).toEqual(['A', 'c', 'b', 'd']);
    });

    it('filters by any word, a long one too, and counts', async () => {
      await store.add({ [city.id]: 'Lisbon' });
      await store.add({ [city.id]: 'Oslo', [state.id]: 'Doing' });
      const long = 'a word of more than the fifty bytes that LIKE may have in D1, 100%';
      await store.add({ [city.id]: long });
      expect(await names({ search: 'LISB' })).toEqual(['Lisbon']);
      expect(await names({ search: 'doing' })).toEqual(['Oslo']);
      expect(await names({ search: long })).toEqual([long]);
      expect(await names({ search: '%' })).toEqual([long]);
      expect(await store.read(ask({ search: 'nowhere' }))).toEqual({ rows: [], more: false, matching: 0, all: undefined });
      expect(await store.read(ask({ size: 2 }))).toMatchObject({ more: true, matching: 3, all: 3 });
    });

    it('reads in pages, from the last row in the base’s own order', async () => {
      await store.addMany(Array.from({ length: 25 }, (_, i) => ({ [city.id]: `n${i}` })));
      for (const sort of [[], [{ column: city.id, dir: 'desc' as const }]]) {
        const a = await store.read(ask({ size: 10, sort }));
        const b = await store.read(ask({ size: 10, sort, after: a.rows }));
        const c = await store.read(ask({ size: 10, sort, after: [...a.rows, ...b.rows] }));
        expect([a.more, b.more, c.more]).toEqual([true, true, false]);
        expect(new Set([...a.rows, ...b.rows, ...c.rows].map((r) => r.id)).size).toBe(25);
      }
      expect(await names({ size: 2 })).toEqual(['n0', 'n1']);
    });

    it('two windows on one row: the second edit is refused and has both values', async () => {
      const other = window2();
      const row = await store.add({ [city.id]: 'Porto', [visits.id]: 1 });
      const [theirs] = (await other.read(ask())).rows;
      const mine = await store.set(row, city, 'Braga');
      expect(mine.version).toBe(2);
      const refused = await other.set(theirs!, city, 'Faro').catch((e) => e);
      expect(refused).toBeInstanceOf(Stale);
      expect(refused.mine).toBe('Faro');
      expect(refused.now.values[city.id]).toBe('Braga');
      expect((await store.read(ask())).rows[0]!.values[city.id]).toBe('Braga');
      // "Use mine" writes over the row as it is now.
      expect((await other.set(refused.now, city, 'Faro')).values[city.id]).toBe('Faro');
      await expect(store.remove(mine)).rejects.toThrow('changed on another computer');
      await other.remove((await other.read(ask())).rows[0]!);
      const gone = await store.set(mine, city, 'x').catch((e) => e);
      expect(gone).toBeInstanceOf(Stale);
      expect(gone.now).toBeNull();
    });

    it('adds a column another computer made, and takes one away', async () => {
      await store.add({ [city.id]: 'Rome' });
      const more: Column = { id: newId('c'), name: 'Note', type: 'text', editable: true };
      columns = [...columns, more];
      const [row] = (await store.read(ask())).rows;
      expect(row!.values[more.id]).toBeNull();
      expect((await store.set(row!, more, 'hot')).values[more.id]).toBe('hot');
      await store.addColumn(more);
      await store.dropColumn(more);
      await store.dropColumn(more);
      columns = columns.slice(0, -1);
      expect((await store.read(ask())).rows).toHaveLength(1);
    });

    it('brings in 5,000 rows, and goes on after a stop without writing one twice', async () => {
      const rows = Array.from({ length: 5000 }, (_, i) => ({ [city.id]: `row ${i}, "x"\n`, [visits.id]: i }));
      const job = { top: null, written: 0 };
      let n = 0;
      // The fourth part is written, but its answer is lost.
      const { send } = fake;
      fake.send = async (r) => {
        const got = await send(r);
        if (/^INSERT/.test((r.body as any)?.sql ?? '') && ++n === 4) throw new Error('socket hang up');
        return got;
      };
      const flaky = window2();
      await expect(flaky.addMany(rows, { start: job })).rejects.toMatchObject({ trouble: 'offline' });
      expect(job.written).toBe(1500);
      await flaky.addMany(rows, { start: job });
      expect(await store.count()).toBe(5000);
      const top = (await store.read(ask({ size: 3 }))).rows;
      expect(top.map((r) => r.values[visits.id])).toEqual([0, 1, 2]);
      expect(top[1]!.values[city.id]).toBe('row 1, "x"\n');
    });

    it('says the rows are gone when the table is', async () => {
      await store.drop();
      await expect(store.read(ask())).rejects.toMatchObject({ trouble: 'gone' });
    });
  });
}
