// The gateway on both databases, in the test: Node's SQLite answering as D1 does, and Postgres itself (PGlite).
import { PGlite, types } from '@electric-sql/pglite';
import { d1Store } from '@helenite/db-gateway';
import { d1 } from '@helenite/db-gateway/testing/sqlite';
import { APP, Gateway } from '@helenite/db-gateway/testing/stage';
import { pgStore, type Pg } from '../src/web/db-pg-store';
import { openDb } from './sqlite';

export { d1 } from '@helenite/db-gateway/testing/sqlite';
export { APP, AT, Gateway, migrations, newKey, SAMPLE, sha } from '@helenite/db-gateway/testing/stage';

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
