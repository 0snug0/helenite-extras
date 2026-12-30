// The gateway: who gets in, what it lets through, and the same answers on SQLite and Postgres.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { check } from '@helenite/db-gateway';
import { toPostgres } from '../src/web/db-postgres';
import { APP, AT, Gateway, newKey, onD1, onPostgres, SAMPLE, sha } from './db-stage';

const q = (await import(`${SAMPLE}/queries.js`)) as Record<string, string>;
const pgText = (sql: string, ddl = false) => toPostgres(sql, check(sql, { migration: ddl }).tokens, { ddl }).replace(/\s+/g, ' ').trim();
const add = (g: Gateway, id: string, title: string, status = 'later') => g.one(q.add!, [id, title, '', status, AT, AT]);

describe('what a gateway lets through', () => {
  it.each([
    'pragma table_info(books)', 'attach database x as y', 'select 1; drop table books', 'select * from _helenite_state', 'select * from sqlite_master', 'select * from pg_roles', 'select * from information_schema.tables',
    'select load_extension(title) from books', 'select set_config(title, title, 1) from books', 'select "id" from books', 'select $$x$$', "select e'x'", 'select * into x from books', 'create table x (id text)', 'drop table books',
    'delete from books returning id', 'vacuum', 'begin', 'select 1 /* /* */ */', 'explain select 1', 'with a as (select 1 as x) drop table books', 'set role postgres', '', 'copy books from program', 'select ? as x -- \0',
  ])('refuses %s', (sql) => {
    expect(() => check(sql)).toThrow();
  });
  it('takes the sample app’s statements and migrations', () => {
    for (const sql of Object.values(q)) if (typeof sql === 'string') expect(() => check(sql)).not.toThrow();
    expect(check('with recent (id) as (select id from books), b as (select id from recent) select count(*) as n from b').verb).toBe('select');
    expect(() => check('create trigger x', { migration: true })).toThrow(/tables and indexes/);
    expect(() => check('create view x as select 1', { migration: true })).toThrow(/tables and indexes/);
  });
});

describe('SQL as Postgres is told it', () => {
  it.each([
    ['select id from books where title like ? order by title', "select id from books where title ilike $1 escape '' order by title nulls first"],
    ["select id from books where (title like '%' || ? || '%' and status = ?) order by title desc, id limit ?", "select id from books where (title ilike '%' || $1 || '%' escape '' and status = $2) order by title desc nulls last , id nulls first limit $3"],
    ["select id from books where title like ? escape '!'", "select id from books where title ilike $1 escape '!'"],
    ['select row_number() over (partition by status order by title desc) as n from books', 'select row_number() over (partition by status order by title desc nulls last ) as n from books'],
    ['select avg(distinct stars) as a from ratings', 'select avg(distinct (stars)::double precision) as a from ratings'],
    ['select cast(weight as bigint) as w from ratings order by w nulls last', 'select cast(trunc((weight )::numeric) as bigint) as w from ratings order by w nulls last'],
    ["select '?' as x, lower(?) as y -- ?", "select '?' as x, lower(($1) collate \"C\") as y"],
  ])('%s', (sql, there) => {
    expect(pgText(sql)).toBe(there);
  });
  it('gives text columns the order of their characters', () => {
    expect(pgText("create table a (id text primary key not null, b text default '', c bigint)", true)).toBe('create table a (id text collate "C" primary key not null, b text collate "C" default \'\', c bigint)');
    expect(pgText('alter table a add column d text', true)).toBe('alter table a add column d text collate "C"');
  });
});

describe.each(['SQLite', 'Postgres'])('a gateway on %s', (which) => {
  let g: Gateway;
  let db: PGlite | undefined;
  const make = async () => {
    if (which === 'SQLite') return onD1();
    const made = await onPostgres();
    db = made.db;
    return made.gateway;
  };
  beforeEach(async () => {
    await db?.close();
    g = await (await make()).ready();
  });
  afterAll(() => db?.close());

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
    g = which === 'SQLite' ? onD1() : (await db!.close(), await make());
    await g.call('phase', { to: 'loading' });
    const { migrations } = await import('./db-stage');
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

describe('the same answers on both', () => {
  let lite: Gateway;
  let pg: Gateway;
  let db: PGlite;
  beforeAll(async () => {
    lite = await onD1().ready();
    ({ gateway: pg, db } = await onPostgres());
    await pg.ready();
  });
  afterAll(() => db.close());
  const both = async (sql: string, values: unknown[] = [], tables: string[] = []) => {
    const here = await lite.one(sql, values, tables);
    expect(await pg.one(sql, values, tables), sql).toEqual(here);
    return here;
  };
  it('to the sample app’s statements, in the same order', async () => {
    const books: [string, string, number | null][] = [['b1', 'Dune', 412], ['b2', 'emma', null], ['b3', 'Éclair', 90], ['b4', 'éclair 100%', null], ['b5', 'Zoo', 0], ['b6', 'a_b', 5], ['b7', 'a\\b', 7]];
    for (const [id, title, pages] of books) {
      await both(q.add!, [id, title, '', 'later', AT, AT]);
      await both('update books set pages = ?, updated_at = ? where id = ?', [pages, AT, id]);
    }
    await both(q.rate!, ['r1', 'b1', 5, AT]);
    await both(q.rate!, ['r2', 'b1', 4, AT]);
    await both(q.rate!, ['r3', 'b2', 1, AT]);
    await both(q.rate!, ['r4', 'b3', 2, AT]);
    await both(q.edit!, ['Dune', 'F. Herbert', 'done', AT, 'b1', AT]);
    await both(q.list!, ['', '']);
    await both(q.counts!);
    await both(q.average!);
    await both(q.ranked!);
    for (const like of ['%É%', '%DUNE%', '%0%', 'a_b', '%\\%', '%100%']) await both(q.search!, [like]);
    await both('select id, title from books where title like ? order by title desc', ['%E%']);
    expect((await both('select id from books order by pages, id')).slice(0, 2)).toEqual([{ id: 'b2' }, { id: 'b4' }]);
    await both('select id, pages from books order by pages desc, id desc limit 4 offset 1');
    await both('select sum(pages) as s, avg(pages) as a, min(title) as l, max(title) as h, count(distinct status) as c from books');
    await both('select cast(weight * 2.7 as bigint) as w, stars / 2 as half from ratings order by id');
    await both('select id, lag(id) over (order by pages desc, id) as before from books order by id');
    await both('select upper(title) as u, length(title) as l, substr(title, 2, 2) as s from books order by u, id');
    await both('delete from books where id = ?', ['b1'], ['books', 'ratings']);
    await both('select id from ratings order by id');
  });
  it('keeps an app in Postgres to its own schema', async () => {
    await db.exec("create table public.secrets (id text); insert into public.secrets values ('SECRET'); create schema other; create table other.secrets (id text)");
    for (const table of ['public.secrets', 'other.secrets', 'helenite_reading_list._helenite_state']) {
      const r = await pg.raw('batch', { statements: [[`select * from ${table}`, []]] }, pg.friend);
      expect([table, r.body.ok, JSON.stringify(r.body).includes('SECRET')]).toEqual([table, false, false]);
    }
    expect((await db.query('select current_user as u')).rows).toEqual([{ u: 'postgres' }]);
    expect(APP).toBe('reading-list');
  });
});
