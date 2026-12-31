// Node's own SQLite answering as D1 does, to test a gateway on.
import type { DatabaseSync } from 'node:sqlite';
import type { D1 } from '../src';

const { DatabaseSync: Sqlite } = process.getBuiltinModule('node:sqlite');

export function d1(db: DatabaseSync = new Sqlite(':memory:')): D1 {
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
