// The gateway on both databases, in the test: Node's SQLite answering as D1 does, and Postgres itself (PGlite).
import type { DatabaseSync } from 'node:sqlite';
import { PGlite, types } from '@electric-sql/pglite';
import { d1Store, type D1 } from '@helenite/db-gateway';
import { APP, Gateway } from '@helenite/db-gateway/testing/stage';
import { pgStore, type Pg } from '../src/web/db-pg-store';
import { openDb } from './sqlite';

export { APP, AT, Gateway, migrations, newKey, SAMPLE, sha } from '@helenite/db-gateway/testing/stage';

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

export const onD1 = () => new Gateway(d1Store(d1()));
export const onPostgres = async () => {
  const { db, pg } = await pglite();
  return { gateway: new Gateway(pgStore(pg, APP)), db };
};
