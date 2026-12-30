// An app's database in Postgres: a schema and a role of its own. The gateway's own tables belong to the project's owner, so
// the app's statements, which run as the role, cannot reach them, or anything else in the project.
import { GatewayError, type Checked, type DbRow, type DbValue } from './db-rules';
import { Shut, type Meta, type Phase, type Result, type Statement, type Store, type TableInfo } from './db-gateway';
import { toPostgres } from './db-postgres';

export interface PgAnswer { rows: Record<string, unknown>[]; count: number }
export interface PgTx { query(sql: string, values?: unknown[]): Promise<PgAnswer> }
/** One connection's transaction: all of it, or none. */
export type Pg = <T>(work: (tx: PgTx) => Promise<T>) => Promise<T>;

const PAGE = { rows: 1_000, bytes: 2_000_000 };
/** The schema and the role of an app. An id that others could be confused with gets its hash added. */
export function schemaOf(app: string): string {
  const name = `helenite_${app.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(app) && name.length <= 50) return name;
  let hash = 0x811c9dc5;
  for (const c of new TextEncoder().encode(app)) hash = Math.imul(hash ^ c, 0x01000193) >>> 0;
  return `${name.slice(0, 50)}_${hash.toString(16).padStart(8, '0')}`;
}

const value = (v: unknown): DbValue => (v === null || v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : typeof v === 'bigint' ? Number(v) : (v as DbValue));
const plain = (r: Record<string, unknown>): DbRow => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, value(v)]));

export function pgError(e: unknown): Error {
  if (e instanceof GatewayError || e instanceof Shut) return e;
  const { code = '', message = String(e) } = e as { code?: string; message?: string };
  if (/^23/.test(code)) return new GatewayError('constraint', message, 409);
  if (code === '57014') return new GatewayError('timeout', 'Stopped after 10 seconds. Nothing was changed.', 504);
  if (/^40/.test(code)) return new GatewayError('busy', 'The database was busy. Try again.', 409);
  if (code === '42501') return new GatewayError('not-portable', 'That is not a table of this app.');
  if (/^(42|22|0A)/.test(code)) return new GatewayError('bad-request', message);
  return new GatewayError('failed', message, 500);
}

export function pgStore(pg: Pg, app: string): Store {
  const s = schemaOf(app);
  let ready: Promise<unknown> | null = null;
  const setup = () => pg(async ({ query }) => {
    // Two first calls at once would both make it.
    await query('select pg_advisory_xact_lock(hashtext($1))', [s]);
    if ((await query('select 1 as x from pg_namespace n join pg_class c on c.relnamespace = n.oid where n.nspname = $1 and c.relname = $2', [s, '_helenite_state'])).rows.length) return;
    await query(`do $$ begin if not exists (select 1 from pg_roles where rolname = '${s}') then create role ${s} nologin; end if; end $$`);
    await query(`grant ${s} to current_user`);
    await query(`create schema if not exists ${s}`);
    await query(`grant usage, create on schema ${s} to ${s}`);
    await query(`create table ${s}._helenite_state (one integer primary key check (one = 1), phase text not null, hold_id text, hold_until bigint not null default 0)`);
    await query(`insert into ${s}._helenite_state (one, phase) values (1, 'loading')`);
    await query(`create table ${s}._helenite_migrations (number bigint primary key, name text not null, hash text not null, applied_at timestamptz not null default now())`);
    await query(`create table ${s}._helenite_changes (name text primary key, n bigint not null)`);
  });
  const within = async <T>(work: (tx: PgTx) => Promise<T>): Promise<T> => {
    try {
      await (ready ??= setup());
      return await pg(async (tx) => {
        // Supabase sets 0, which prints a double with its last digits cut off.
        await tx.query('set local extra_float_digits = 3');
        return work(tx);
      });
    } catch (e) {
      ready = null;
      throw pgError(e);
    }
  };
  const asApp = async (tx: PgTx) => {
    await tx.query("set local statement_timeout = '10s'");
    await tx.query(`set local search_path = ${s}`);
    await tx.query(`set local role ${s}`);
  };
  const names = async (tx: PgTx) => (await tx.query("select c.relname::text as name from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = $1 and c.relkind = 'r' and c.relname not like '\\_helenite%' order by c.relname collate \"C\"", [s])).rows.map((r) => String(r.name));
  const columnsOf = async (tx: PgTx, table: string) => {
    const { rows } = await tx.query('select column_name::text as name, data_type::text as type from information_schema.columns where table_schema = $1 and table_name = $2 order by ordinal_position', [s, table]);
    if (!rows.length) throw new GatewayError('bad-request', `There is no table ${table}.`);
    return rows.map((r) => ({ name: String(r.name), type: String(r.type) }));
  };
  const raise = (tx: PgTx, tables: string[]) =>
    tables.length ? tx.query(`insert into ${s}._helenite_changes as c (name, n) select x, 1 from unnest($1::text[]) x on conflict (name) do update set n = c.n + 1`, [tables]) : null;

  return {
    meta: () => within(async (tx): Promise<Meta> => {
      const st = (await tx.query(`select phase, hold_id, hold_until from ${s}._helenite_state`)).rows[0]!;
      const counts = new Map((await tx.query(`select name, n from ${s}._helenite_changes`)).rows.map((r) => [String(r.name), Number(r.n)]));
      return {
        phase: st.phase as Phase,
        hold: st.hold_id ? { id: String(st.hold_id), until: Number(st.hold_until) } : null,
        changes: Object.fromEntries((await names(tx)).map((t) => [t, counts.get(t) ?? 0])),
        migrations: (await tx.query(`select number, name, hash from ${s}._helenite_migrations order by number`)).rows.map((r) => ({ number: Number(r.number), name: String(r.name), hash: String(r.hash) })),
      };
    }),
    tables: () => within(async (tx) => {
      const out: TableInfo[] = [];
      for (const name of await names(tx)) {
        const refs = await tx.query(
          `select a.attname::text as c, f.relname::text as t from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace join pg_class f on f.oid = k.confrelid
           join pg_attribute a on a.attrelid = c.oid and a.attnum = any (k.conkey) where k.contype = 'f' and n.nspname = $1 and c.relname = $2`, [s, name]);
        out.push({
          name,
          rows: Number((await tx.query(`select count(*) as n from ${s}.${name}`)).rows[0]!.n),
          columns: await columnsOf(tx, name),
          refs: refs.rows.map((r) => ({ column: String(r.c), table: String(r.t) })),
        });
      }
      return out;
    }),
    batch: (statements: Statement[], tables, now) => within(async (tx) => {
      if (tables.length) {
        // The lock keeps a hold from starting until this is done.
        const st = (await tx.query(`select phase, hold_until from ${s}._helenite_state for share`)).rows[0]!;
        if (st.phase !== 'open' || Number(st.hold_until) > now) throw new Shut();
      }
      await asApp(tx);
      const out: Result[] = [];
      for (const x of statements) {
        const got = await tx.query(toPostgres(x.sql, x.tokens), x.values);
        out.push(x.verb === 'select' ? got.rows.map(plain) : { changes: got.count });
      }
      await tx.query('reset role');
      await raise(tx, tables);
      return out;
    }),
    dump: (table, after) => within(async (tx) => {
      const columns = (await columnsOf(tx, table)).map((c) => c.name);
      const size = columns.map((c) => `coalesce(length(${c}::text), 0) + 8`).join(' + ');
      const page = `select ${columns.join(', ')}, count(*) over () as _helenite_all, sum(${size}) over (order by id) - (${size}) as _helenite_before from (select * from ${s}.${table}${after === null ? '' : ' where id > $1'} order by id limit ${PAGE.rows + 1}) p`;
      const { rows } = await tx.query(`select * from (${page}) q where _helenite_before < ${PAGE.bytes} order by id limit ${PAGE.rows}`, after === null ? [] : [after]);
      const more = rows.length > 0 && Number(rows[0]!._helenite_all) > rows.length;
      return { rows: rows.map(({ _helenite_all, _helenite_before, ...row }) => plain(row)), more };
    }),
    migrate: (m, statements: Checked[]) => within(async (tx) => {
      await asApp(tx);
      await tx.query("set local statement_timeout = '120s'");
      for (const x of statements) await tx.query(toPostgres(x.sql, x.tokens, { ddl: x.verb === 'create' || x.verb === 'alter' }));
      // So that a page of rows can hold two that point at each other, as in SQLite.
      const { rows } = await tx.query("select c.relname::text as t, k.conname::text as k from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace where k.contype = 'f' and not k.condeferrable and n.nspname = $1", [s]);
      for (const r of rows) await tx.query(`alter table ${r.t} alter constraint "${String(r.k).replaceAll('"', '""')}" deferrable initially immediate`);
      await tx.query('reset role');
      await tx.query(`insert into ${s}._helenite_migrations (number, name, hash) values ($1, $2, $3)`, [m.number, m.name, m.hash]);
      await raise(tx, await names(tx));
    }),
    clear: () => within(async (tx) => {
      for (const t of await names(tx)) await tx.query(`drop table ${s}.${t} cascade`);
      await tx.query(`delete from ${s}._helenite_migrations`);
      await tx.query(`delete from ${s}._helenite_changes`);
      await tx.query(`update ${s}._helenite_state set phase = 'loading', hold_id = null, hold_until = 0`);
    }),
    setPhase: (phase) => within(async (tx) => {
      if (phase === 'open') await tx.query(`delete from ${s}._helenite_changes where exists (select 1 from ${s}._helenite_state where phase = 'loading')`);
      await tx.query(`update ${s}._helenite_state set phase = $1, hold_id = null, hold_until = 0`, [phase]);
    }),
    hold: (id, until, now) => within(async (tx) => {
      const { count } = await tx.query(`update ${s}._helenite_state set hold_id = $1, hold_until = $2 where hold_id is null or hold_id = $3 or hold_until <= $4`, [until ? id : null, until, id, now]);
      return count > 0;
    }),
    load: (table, list) => within(async (tx) => {
      const columns = (await columnsOf(tx, table)).map((c) => c.name);
      if (list.some((r) => Object.keys(r).length !== columns.length || columns.some((c) => !(c in r)))) throw new GatewayError('bad-request', `The rows do not fit the table ${table}.`);
      await tx.query('set constraints all deferred');
      await tx.query(`insert into ${s}.${table} (${columns.join(', ')}) select ${columns.join(', ')} from json_populate_recordset(null::${s}.${table}, $1::text::json) on conflict (id) do nothing`, [JSON.stringify(list)]);
    }),
  };
}
