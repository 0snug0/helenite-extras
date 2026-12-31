// What every store has to do behind the gateway: who gets in, what it lets through, and what comes back. Each host runs it
// on its own store.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { AT, Gateway, migrations, newKey, SAMPLE, sha } from './stage';

/** `make` gives a gateway on a new, empty database, not open yet. */
export function storeSuite(which: string, make: () => Promise<{ gateway: Gateway; close?: () => Promise<unknown> }>): void {
  describe(`a gateway on ${which}`, async () => {
    const q = (await import(/* @vite-ignore */ `${SAMPLE}/queries.js`)) as Record<string, string>;
    const add = (g: Gateway, id: string, title: string, status = 'later') => g.one(q.add!, [id, title, '', status, AT, AT]);
    let g: Gateway;
    let close: (() => Promise<unknown>) | undefined;
    beforeEach(async () => {
      await close?.();
      ({ gateway: g, close } = await make());
      await g.ready();
    });
    afterAll(() => close?.());

    it('answers only a key on its list, and never a browser', async () => {
      for (const key of [null, '', newKey(), g.owner.slice(1), sha(g.owner)]) {
        for (const op of ['state', 'batch', 'dump', 'nonsense']) expect(await g.raw(op, {}, key)).toEqual({ status: 401, body: { ok: false, error: { code: 'no-key', message: 'This key does not open the database.' } } });
      }
      expect((await g.raw('state', {}, g.owner, { origin: 'https://evil.example' })).body.error.code).toBe('browser');
      const pre = await g.fetch({ method: 'OPTIONS', headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' } });
      expect([pre.status, [...pre.headers.keys()].filter((h) => h.startsWith('access-control'))]).toEqual([403, []]);
      expect((await g.raw('state', {}, g.friend)).body.value.you).toEqual({ name: 'Ana', owner: false });
      g.keys = JSON.stringify([{ name: 'This Mac', sha256: sha(g.owner), owner: true }]);
      expect((await g.raw('state', {}, g.friend)).status).toBe(401);
      g.keys = 'damaged';
      expect((await g.raw('state')).status).toBe(401);
    });

    it('keeps what changes the whole database for the owner', async () => {
      for (const [op, args] of [['migrate', {}], ['phase', { to: 'closed' }], ['load', { table: 'books', rows: [] }], ['hold', { id: 'x', seconds: 5 }]] as const) {
        expect((await g.raw(op, args, g.friend)).body.error.code).toBe('not-owner');
      }
    });

    it('runs a batch as one, and counts what changed', async () => {
      const before = (await g.call('state')).changes;
      expect(before).toEqual({ books: 0, ratings: 0 });
      const { results } = await g.call('batch', { statements: [[q.add, ['b1', 'Dune', '', 'later', AT, AT]], [q.rate, ['r1', 'b1', 5, AT]], ['select count(*) as n from books', []]] }, g.friend);
      expect(results).toEqual([{ changes: 1 }, { changes: 1 }, [{ n: 1 }]]);
      const failed = await g.raw('batch', { statements: [[q.add, ['b2', 'Emma', '', 'later', AT, AT]], [q.add, ['b1', 'Again', '', 'later', AT, AT]]] }, g.friend);
      expect(failed.body.error.code).toBe('constraint');
      expect(await g.one('select count(*) as n from books')).toEqual([{ n: 1 }]);
      expect((await g.call('state')).changes).toEqual({ books: 1, ratings: 1 });
      expect(await g.one(q.remove!, ['b1'], ['books', 'ratings'])).toEqual({ changes: 1 });
      expect(await g.one('select count(*) as n from ratings')).toEqual([{ n: 0 }]);
      expect((await g.call('state')).changes).toEqual({ books: 2, ratings: 2 });
    });

    it('refuses a write while it is held, for good once it is closed, and reads until then', async () => {
      await add(g, 'b1', 'Dune');
      expect((await g.call('hold', { id: 'move-1', seconds: 60 })).held).toBe(true);
      const write = () => g.raw('batch', { statements: [[q.add, ['b2', 'Emma', '', 'later', AT, AT]]] }, g.friend);
      expect((await write()).body.error.code).toBe('held');
      expect(await g.one('select id from books')).toEqual([{ id: 'b1' }]);
      expect((await g.raw('hold', { id: 'move-2', seconds: 60 })).body.error.code).toBe('held');
      g.now += 61_000;
      expect((await write()).body.ok).toBe(true);
      await g.call('hold', { id: 'move-2', seconds: 60 });
      await g.call('hold', { id: 'move-2', seconds: 0 });
      expect((await g.call('state')).held).toBe(false);
      expect((await g.raw('phase', { to: 'loading' })).body.error.code).toBe('constraint');
      await g.call('phase', { to: 'closed' });
      expect((await write()).body.error.code).toBe('moved');
      expect((await g.raw('batch', { statements: [['select id from books', []]] }, g.friend)).body.error.code).toBe('moved');
    });

    it('loads pages of rows, also twice, and gives the same rows back', async () => {
      await close?.();
      ({ gateway: g, close } = await make());
      await g.call('phase', { to: 'loading' });
      for (const m of migrations()) await g.call('migrate', m);
      const texts = ['é ü 日本', '😀 👩‍👩‍👧', `it's "quoted" \\ back`, '', 'line\nbreak\ttab', "'); drop table books; --", '$1 ? :x', '5', ' '];
      const books = Array.from({ length: 2_300 }, (_, i) => ({ id: `b${String(i).padStart(5, '0')}`, title: texts[i % texts.length]!, author: '', status: 'later', added_at: AT, updated_at: AT, pages: [null, 0, -7, 9007199254740991][i % 4]! }));
      const ratings = [0.1, 1e21, 5e-324, 1.7976931348623157e308, -2.5, 1 / 3].map((weight, i) => ({ id: `r${i}`, book_id: books[i]!.id, stars: 5, weight, updated_at: AT }));
      for (let i = 0; i < books.length; i += 500) for (let twice = 0; twice < 2; twice++) await g.call('load', { table: 'books', rows: books.slice(i, i + 500) });
      await g.call('load', { table: 'ratings', rows: ratings });
      expect((await g.raw('dump', { table: 'books' }, g.friend)).body.error.code).toBe('loading');
      expect((await g.raw('load', { table: 'ratings', rows: [{ ...ratings[0], id: 'r9', book_id: 'nobody' }] })).body.error.code).toBe('constraint');
      await g.call('phase', { to: 'open' });
      expect((await g.raw('load', { table: 'books', rows: [] })).body.error.code).toBe('constraint');
      const dump = async (table: string) => {
        const out: any[] = [];
        for (let more = true; more; ) {
          const page = await g.call('dump', { table, after: out.at(-1)?.id ?? null }, g.friend);
          out.push(...page.rows);
          more = page.more;
        }
        return out;
      };
      expect(await dump('books')).toEqual(books);
      expect(await dump('ratings')).toEqual(ratings);
      const { tables, migration } = await g.call('state', { schema: true });
      expect(migration).toBe(2);
      expect(tables.map((x: any) => [x.name, x.rows])).toEqual([['books', 2_300], ['ratings', 6]]);
      expect(tables[1].refs).toEqual([{ column: 'book_id', table: 'books' }]);
      expect(tables[1].columns).toContainEqual({ name: 'weight', type: 'double precision' });
    });

    it('gives back the rows of a table with many columns', async () => {
      const names = Array.from({ length: 90 }, (_, i) => `c${i}`);
      await g.call('migrate', { number: 3, name: '0003-wide.sql', hash: 'wide', statements: [`create table wide (id text primary key, ${names.map((n) => `${n} text`).join(', ')})`] });
      await g.one(`insert into wide (id, ${names.join(', ')}) values (?, ${names.map(() => '?').join(', ')})`, ['w1', ...names], ['wide']);
      expect(await g.call('dump', { table: 'wide', after: null })).toEqual({ rows: [{ id: 'w1', ...Object.fromEntries(names.map((n) => [n, n])) }], more: false });
    });

    it('takes more values than D1 binds', async () => {
      const ids = Array.from({ length: 150 }, (_, i) => `b${i}`);
      for (const id of ids.slice(0, 3)) await add(g, id, 'x');
      expect(await g.one(`select count(*) as n from books where id in (${ids.map(() => '?').join(', ')})`, ids)).toEqual([{ n: 3 }]);
    });

    it('says what is wrong, and nothing of its own tables', async () => {
      expect((await g.raw('batch', { statements: [['select nothing from books', []]] })).body.error.code).toBe('bad-request');
      expect((await g.raw('batch', { statements: [['select id from books where id = ?', []]] })).body.error.message).toBe('The SQL has 1 ? and 0 values were given.');
      expect((await g.raw('dump', { table: 'nothing' })).body.error.code).toBe('bad-request');
      expect((await g.raw('migrate', { number: 2, name: 'x', hash: 'x', statements: [] })).body.error.message).toContain('already ran');
      expect((await g.raw('migrate', { number: 3, name: '0003-x.sql', hash: 'x', statements: ['alter table books add column x text', 'drop table nothing'] })).body.ok).toBe(false);
      expect((await g.call('state')).migration).toBe(2);
      expect(await g.one('select count(*) as n from books')).toEqual([{ n: 0 }]);
    });
  });
}
