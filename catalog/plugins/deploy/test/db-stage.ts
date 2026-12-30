// The gateway on both databases, in the test: Node's SQLite answering as D1 does, and Postgres itself (PGlite).
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { PGlite, types } from '@electric-sql/pglite';
import { splitStatements } from '../src/db/sql';
import { d1Store, type D1 } from '../src/web/db-d1';
import { serve, type Store } from '../src/web/db-gateway';
import { pgStore, type Pg } from '../src/web/db-pg-store';
import { openDb } from './sqlite';

export const APP = 'reading-list';
export const SAMPLE = fileURLToPath(new URL('./fixtures/reading-list', import.meta.url));
export const AT = '2026-12-30T09:00:00.000Z';

export function d1(db: DatabaseSync = openDb()): D1 {
  db.exec('pragma foreign_keys = on');
  const statement = (sql: string, values: any[] = []): any => ({ sql, values, bind: (...v: unknown[]) => statement(sql, v) });
  return {
    prepare: (sql) => statement(sql),
    async batch(list: any[]) {
      db.exec('begin immediate');
      try {
        const out = list.map(({ sql, values }) => {
          if (values.length > 100) throw new Error('D1_ERROR: too many SQL variables: SQLITE_ERROR');
          const s = db.prepare(sql);
          const v = values.map((x: unknown) => (Number.isSafeInteger(x) ? BigInt(x as number) : x));
          return s.columns().length ? { results: s.all(...v).map((r) => ({ ...r })), meta: { changes: 0 } } : { results: [], meta: { changes: Number(s.run(...v).changes) } };
        });
        db.exec('commit');
        return out as any;
      } catch (e) {
        if (db.isTransaction) db.exec('rollback');
        throw new Error(`D1_ERROR: ${(e as Error).message}: SQLITE_CONSTRAINT`);
      }
    },
  };
}

export async function pglite(): Promise<{ db: PGlite; pg: Pg }> {
  const db = await PGlite.create({ parsers: { [types.INT8]: Number, [types.NUMERIC]: Number } });
  // As a Supabase project has it.
  await db.exec('alter database postgres set extra_float_digits = 0; set extra_float_digits = 0');
  return {
    db,
    pg: (work) => db.transaction((tx) => work({
      query: async (sql, values = []) => {
        const r = await tx.query<Record<string, unknown>>(sql, values as any[]);
        return { rows: r.rows, count: r.affectedRows ?? 0 };
      },
    })) as any,
  };
}

export const sha = (key: string) => createHash('sha256').update(key).digest('hex');
export const newKey = () => randomBytes(32).toString('base64url');
export const migrations = () => fs.readdirSync(path.join(SAMPLE, 'migrations')).sort().map((name) => {
  const sql = fs.readFileSync(path.join(SAMPLE, 'migrations', name), 'utf8');
  return { number: Number(name.slice(0, 4)), name, hash: sha(sql), statements: splitStatements(sql) };
});

export class Gateway {
  owner = newKey();
  friend = newKey();
  now = Date.now();
  keys = JSON.stringify([{ name: 'This Mac', sha256: sha(this.owner), owner: true }, { name: 'Ana', sha256: sha(this.friend), owner: false }]);
  constructor(readonly store: Store) {}
  fetch(init: RequestInit): Promise<Response> {
    return serve(new Request('https://gateway.example/', init), { app: APP, keys: this.keys, store: this.store, now: () => this.now });
  }
  async raw(op: string, args: unknown = {}, key: string | null = this.owner, headers: Record<string, string> = {}): Promise<{ status: number; body: any }> {
    const res = await this.fetch({ method: 'POST', headers: { ...(key ? { 'x-helenite-key': key } : {}), ...headers }, body: JSON.stringify({ v: 1, op, args }) });
    return { status: res.status, body: await res.json() };
  }
  async call(op: string, args: unknown = {}, key: string = this.owner): Promise<any> {
    const { body } = await this.raw(op, args, key);
    if (!body.ok) throw Object.assign(new Error(body.error.message), { code: body.error.code });
    return body.value;
  }
  one = async (sql: string, values: unknown[] = [], tables: string[] = [], key = this.friend) => (await this.call('batch', { statements: [[sql, values]], tables }, key)).results[0];
  async ready(): Promise<this> {
    await this.call('phase', { to: 'loading' });
    for (const m of migrations()) await this.call('migrate', m);
    await this.call('phase', { to: 'open' });
    return this;
  }
}
export const onD1 = () => new Gateway(d1Store(d1()));
export const onPostgres = async () => {
  const { db, pg } = await pglite();
  return { gateway: new Gateway(pgStore(pg, APP)), db };
};
