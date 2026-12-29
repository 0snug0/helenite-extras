// Cloudflare's D1 answers over a SQLite database: Node's own, or the local D1 that wrangler runs.
import { DatabaseSync } from 'node:sqlite';
import type { ApiRequest } from '../src/token';
import type { Send } from '../src/store/cloudflare';

export type Run = (sql: string, params: string[]) => Promise<unknown[]> | unknown[];
const UUID = '01234567-89ab-4cde-8f01-23456789abcd';

export function sqliteRun(): Run {
  const db = new DatabaseSync(':memory:');
  return (sql, params) => db.prepare(sql).all(...params);
}

export function fakeCloudflare(run: Run) {
  const fake = {
    sent: [] as ApiRequest[],
    made: false,
    size: 1000,
    /** Answers in place of the next request, or of all while it is a function. */
    fail: null as null | ((r: ApiRequest) => { status: number; text: string } | null),
    send: (async (r) => {
      fake.sent.push(r);
      const failed = fake.fail?.(r);
      if (failed) return failed;
      const ok = (result: unknown) => ({ status: 200, text: JSON.stringify({ success: true, errors: [], result }) });
      if (r.method === 'GET') return ok(fake.made ? [{ uuid: UUID, name: 'helenite-bases' }] : []);
      if (r.path === '/d1/database') {
        fake.made = true;
        return ok({ uuid: UUID });
      }
      const { sql, params = [] } = r.body as { sql: string; params?: string[] };
      try {
        return ok([{ success: true, results: await run(sql, params), meta: { size_after: fake.size } }]);
      } catch (e) {
        return refuse(400, 7500, `${(e as Error).message}: SQLITE_ERROR`);
      }
    }) as Send,
  };
  return fake;
}

export const refuse = (status: number, code: number, message: string) => ({ status, text: JSON.stringify({ success: false, errors: [{ code, message }], result: null }) });
