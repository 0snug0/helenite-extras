// Node's own SQLite answering as D1 does, to test a gateway on.
import type { DatabaseSync } from 'node:sqlite';
import type { D1 } from '../src';

const { DatabaseSync: Sqlite } = process.getBuiltinModule('node:sqlite');

/** What Cloudflare holds D1's and a Durable Object's SQLite to (workerd, `sqlite-policy.h`), which Node's own is not. */
const LIMITS = { sqlLength: 100_000, column: 100, exprDepth: 100, compoundSelect: 5, functionArg: 127, likePatternLength: 50, variableNumber: 100, triggerDepth: 10 };
/** A database in memory with those limits. */
export const cloudflareSqlite = (): DatabaseSync => new (Sqlite as new (path: string, options: object) => DatabaseSync)(':memory:', { limits: LIMITS });

export function d1(db: DatabaseSync = cloudflareSqlite()): D1 {
  db.exec('pragma foreign_keys = on');
  const statement = (sql: string, values: any[] = []): any => ({ sql, values, bind: (...v: unknown[]) => statement(sql, v) });
  return {
    prepare: (sql) => statement(sql),
    async batch(list: any[]) {
      db.exec('begin immediate');
      try {
        const out = list.map(({ sql, values }) => {
          if (values.length > 100) throw new Error('D1_ERROR: too many SQL variables: SQLITE_ERROR');
          const s: any = db.prepare(sql);
          const v = values.map((x: unknown) => (Number.isSafeInteger(x) ? BigInt(x as number) : x));
          return s.columns().length ? { results: s.all(...v).map((r: object) => ({ ...r })), meta: { changes: 0 } } : { results: [], meta: { changes: Number(s.run(...v).changes) } };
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
