// An app's database in SQLite, asked as Cloudflare's D1 is: a list of statements that is one transaction. Nothing in it can
// branch, so a write carries a statement that fails when the database is not open. Deploy hands it D1 itself, and
// Helenite's relay the storage of a Durable Object, so both run the same SQL.
import { Shut, type Meta, type Phase, type Result, type Statement, type Store, type TableInfo } from './gateway';
import { GatewayError, type Checked, type DbRow } from './rules';

export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
}
export interface D1 {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<{ results: DbRow[]; meta: { changes?: number } }[]>;
}

const SETUP = [
  "create table if not exists _helenite_state (one integer primary key check (one = 1), phase text not null, hold_id text, hold_until integer not null default 0)",
  "insert into _helenite_state (one, phase) values (1, 'loading') on conflict (one) do nothing",
  'create table if not exists _helenite_migrations (number integer primary key, name text not null, hash text not null, applied_at text not null)',
  'create table if not exists _helenite_changes (name text primary key, n integer not null)',
  'create table if not exists _helenite_guard (ok integer not null)',
];
/** Adds a row, and so fails, unless the database may be changed now. */
const GUARD = "insert into _helenite_guard (ok) select null from _helenite_state where not (phase = 'open' and hold_until <= ?)";
/** The app's own: not the gateway's, SQLite's or Cloudflare's, nor those of its local runtime. */
const TABLES = "select name from sqlite_master where type = 'table' and name not like '\\_helenite%' escape '\\' and name not like 'sqlite\\_%' escape '\\' and name not like '\\_cf%' escape '\\' and name not like '\\_\\_miniflare%' escape '\\'";
const COUNT_ALL = `insert into _helenite_changes (name, n) select name, 1 from (${TABLES}) where true on conflict (name) do update set n = n + 1`;
/** D1 binds at most this many values to one statement. */
const MAX_BOUND = 100;
const PAGE = { rows: 1_000, bytes: 2_000_000 };

/** Terms added up in pairs: one after the other, each is a level deeper, and Cloudflare's SQLite stops at 100 levels. */
function sum(terms: string[]): string {
  if (terms.length < 2) return terms[0] ?? '0';
  const half = terms.length >> 1;
  return `(${sum(terms.slice(0, half))} + ${sum(terms.slice(half))})`;
}

/** With too many values to bind, they go in as one JSON text, and each `?` takes its own out of it. */
export function bound(s: Pick<Statement, 'sql' | 'tokens' | 'values'>): { sql: string; values: unknown[] } {
  if (s.values.length <= MAX_BOUND) return { sql: s.sql, values: s.values };
  let sql = '';
  let from = 0;
  let n = 0;
  for (const t of s.tokens) {
    if (t.text !== '?' || t.kind !== 'op') continue;
    sql += `${s.sql.slice(from, t.start)}(?1 ->> ${n++})`;
    from = t.end;
  }
  return { sql: sql + s.sql.slice(from), values: [JSON.stringify(s.values)] };
}

export function d1Error(e: unknown): Error {
  if (e instanceof GatewayError || e instanceof Shut) return e;
  const message = String((e as Error)?.message ?? e).replace(/^D1_\w+:\s*/, '').replace(/:?\s*SQLITE_\w+(\s*\([^)]*\))?\s*$/, '');
  if (/_helenite_guard/.test(message)) return new Shut();
  if (/constraint/i.test(message)) return new GatewayError('constraint', message, 409);
  if (/too big|too large|TOOBIG/i.test(message)) return new GatewayError('too-large', message, 413);
  if (/syntax error|no such (table|column|function)|has no column|ambiguous|datatype mismatch|wrong number of/i.test(message)) return new GatewayError('bad-request', message);
  if (/timed? ?out|exceeded|reset/i.test(message)) return new GatewayError('timeout', message, 504);
  return new GatewayError('failed', message, 500);
}

export function d1Store(db: D1, date = () => new Date().toISOString()): Store {
  let ready: Promise<unknown> | null = null;
  const all = async (list: { sql: string; values?: unknown[] }[]) => {
    ready ??= db.batch(SETUP.map((s) => db.prepare(s)));
    try {
      await ready;
      return await db.batch(list.map(({ sql, values }) => (values?.length ? db.prepare(sql).bind(...values) : db.prepare(sql))));
    } catch (e) {
      ready = null;
      throw d1Error(e);
    }
  };
  const rows = async (sql: string, ...values: unknown[]) => (await all([{ sql, values }]))[0]!.results;
  const tableNames = async () => (await rows(`${TABLES} order by name`)).map((r) => String(r.name));
  const columnsOf = async (table: string) => {
    const columns = (await rows('select name, type from pragma_table_info(?)', table)).map((r) => ({ name: String(r.name), type: String(r.type).toLowerCase() }));
    if (!columns.length) throw new GatewayError('bad-request', `There is no table ${table}.`);
    return columns;
  };
  return {
    async meta(): Promise<Meta> {
      const [state, changes, migrations] = await all([
        { sql: 'select phase, hold_id, hold_until from _helenite_state' },
        { sql: `select t.name as name, coalesce(c.n, 0) as n from (${TABLES}) t left join _helenite_changes c on c.name = t.name order by t.name` },
        { sql: 'select number, name, hash from _helenite_migrations order by number' },
      ]);
      const s = state!.results[0]!;
      return {
        phase: s.phase as Phase,
        hold: s.hold_id ? { id: String(s.hold_id), until: Number(s.hold_until) } : null,
        changes: Object.fromEntries(changes!.results.map((r) => [r.name, Number(r.n)])),
        migrations: migrations!.results.map((r) => ({ number: Number(r.number), name: String(r.name), hash: String(r.hash) })),
      };
    },
    async tables(): Promise<TableInfo[]> {
      const names = await tableNames();
      const got = names.length ? await all(names.flatMap((n) => [
        { sql: `select count(*) as n from ${n}` },
        { sql: 'select name, type from pragma_table_info(?)', values: [n] },
        { sql: 'select "from" as c, "table" as t from pragma_foreign_key_list(?)', values: [n] },
      ])) : [];
      return names.map((name, i) => ({
        name,
        rows: Number(got[i * 3]!.results[0]!.n),
        columns: got[i * 3 + 1]!.results.map((r) => ({ name: String(r.name), type: String(r.type).toLowerCase() })),
        refs: got[i * 3 + 2]!.results.map((r) => ({ column: String(r.c), table: String(r.t) })),
      }));
    },
    async batch(statements, tables, now): Promise<Result[]> {
      // D1 counts the rows a cascade deletes too; the app is told of its own, as with the local file.
      const cascades = (s: Checked) => s.verb === 'delete' || s.verb === 'update';
      const sent = statements.flatMap((s) => (cascades(s) ? [s, null] : [s]));
      const before = tables.length ? [{ sql: GUARD, values: [now] }] : [];
      const got = await all([
        ...before,
        ...sent.map((s) => (s ? bound(s) : { sql: 'select changes() as n' })),
        ...tables.map((t) => ({ sql: 'insert into _helenite_changes (name, n) values (?, 1) on conflict (name) do update set n = n + 1', values: [t] })),
      ]);
      let at = before.length;
      return statements.map((s) => {
        const r = got[at++]!;
        if (s.verb === 'select') return r.results;
        return { changes: Number(cascades(s) ? got[at++]!.results[0]!.n : (r.meta.changes ?? 0)) };
      });
    },
    async dump(table, after) {
      const columns = (await columnsOf(table)).map((c) => c.name);
      const size = sum([String(columns.length * 8), ...columns.map((c) => `coalesce(length(${c}), 0)`)]);
      const page = `select ${columns.join(', ')}, count(*) over () as _helenite_all, sum(${size}) over (order by id) - ${size} as _helenite_before from (select * from ${table}${after === null ? '' : ' where id > ?'} order by id limit ${PAGE.rows + 1})`;
      const got = await rows(`select * from (${page}) where _helenite_before < ${PAGE.bytes} order by id limit ${PAGE.rows}`, ...(after === null ? [] : [after]));
      const more = got.length > 0 && Number(got[0]!._helenite_all) > got.length;
      return { rows: got.map(({ _helenite_all, _helenite_before, ...row }) => row), more };
    },
    async migrate(m, statements: Checked[]) {
      await all([
        { sql: 'pragma defer_foreign_keys = on' },
        ...statements.map((s) => ({ sql: s.sql })),
        { sql: 'insert into _helenite_migrations (number, name, hash, applied_at) values (?, ?, ?, ?)', values: [m.number, m.name, m.hash, date()] },
        { sql: COUNT_ALL },
      ]);
    },
    async clear() {
      const names = await tableNames();
      await all([
        { sql: 'pragma defer_foreign_keys = on' },
        ...names.map((n) => ({ sql: `delete from ${n}` })),
        ...names.map((n) => ({ sql: `drop table ${n}` })),
        { sql: 'delete from _helenite_migrations' },
        { sql: 'delete from _helenite_changes' },
        { sql: "update _helenite_state set phase = 'loading', hold_id = null, hold_until = 0" },
      ]);
    },
    async setPhase(phase) {
      await all([
        ...(phase === 'open' ? [{ sql: "delete from _helenite_changes where exists (select 1 from _helenite_state where phase = 'loading')" }] : []),
        { sql: 'update _helenite_state set phase = ?, hold_id = null, hold_until = 0', values: [phase] },
      ]);
    },
    async hold(id, until, now) {
      await all([{ sql: 'update _helenite_state set hold_id = ?, hold_until = ? where hold_id is null or hold_id = ? or hold_until <= ?', values: [until ? id : null, until, id, now] }]);
      const s = (await rows('select hold_id, hold_until from _helenite_state'))[0]!;
      return until ? s.hold_id === id : !s.hold_id;
    },
    async load(table, list) {
      const columns = (await columnsOf(table)).map((c) => c.name);
      const wrong = list.find((r) => Object.keys(r).length !== columns.length || columns.some((c) => !(c in r)));
      if (wrong) throw new GatewayError('bad-request', `The rows do not fit the table ${table}.`);
      // The same page sent again, after an answer that got lost, changes nothing.
      await all([
        { sql: 'pragma defer_foreign_keys = on' },
        { sql: `insert into ${table} (${columns.join(', ')}) select ${columns.map((c) => `value ->> '$.${c}'`).join(', ')} from json_each(?) where true on conflict (id) do nothing`, values: [JSON.stringify(list)] },
      ]);
    },
  };
}
