// The gateway: who gets in, what it lets through, and the same answers on SQLite and Postgres.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { check } from '@helenite/db-gateway';
import { toPostgres } from '../src/web/db-postgres';
import { storeSuite } from '@helenite/db-gateway/testing/suite';
import { APP, AT, type Gateway, onD1, onPostgres, SAMPLE } from './db-stage';

const q = (await import(`${SAMPLE}/queries.js`)) as Record<string, string>;
const pgText = (sql: string, ddl = false) => toPostgres(sql, check(sql, { migration: ddl }).tokens, { ddl }).replace(/\s+/g, ' ').trim();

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

storeSuite('SQLite', async () => ({ gateway: onD1() }));
storeSuite('Postgres', async () => {
  const { gateway, db } = await onPostgres();
  return { gateway, close: () => db.close() };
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
