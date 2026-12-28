// D1 is SQLite: this is Node's own, answering as D1's web API and as a Worker's binding.
import type { DatabaseSync as Db } from 'node:sqlite';

const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
export type { Db };
export const openDb = (): Db => new DatabaseSync(':memory:');

export function rows(db: Db, sql: string, params?: unknown[]): Record<string, unknown>[] {
  if (!params?.length) {
    if (/^\s*(select)/i.test(sql)) return db.prepare(sql).all().map((r) => ({ ...r }));
    db.exec(sql);
    return [];
  }
  return db.prepare(sql).all(Object.fromEntries(params.map((v, i) => [`?${i + 1}`, v])) as any).map((r) => ({ ...r }));
}

export const binding = (db: Db) => ({
  prepare: (sql: string) => {
    const of = (params: unknown[]): any => ({ bind: (...v: unknown[]) => of(v), all: async () => ({ results: rows(db, sql, params) }) });
    return of([]);
  },
});
