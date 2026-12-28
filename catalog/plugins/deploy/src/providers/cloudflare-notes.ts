// The notes and saved data of one app in its D1 database, over the web API.
import { ToolError } from '../run';
import { Moved, type OnlineNote, type OnlineNotes } from '../sync';
import { MAX_TEXT, SQL } from '../web/cloudflare-schema';
import type { CloudflareApi } from './cloudflare-api';

/** One answer stays well under what Helenite takes from an account, 25 MB, also when much of the text is escaped. */
const AT_ONCE = 4_000_000;

export class D1 {
  constructor(private api: CloudflareApi, private id: () => string) {}

  /** D1's web API takes every value as text; the columns' types turn numbers back. */
  async rows<T>(sql: string, ...values: (string | number)[]): Promise<T[]> {
    const got = await this.api.post<{ results?: T[] }[]>(`/d1/database/${this.id()}/query`, { sql, ...(values.length ? { params: values.map(String) } : {}) });
    return got[0]?.results ?? [];
  }

  /** A whole table, in parts by size. */
  async all<T>(table: 'notes' | 'store', key: 'path' | 'name', text: 'text' | 'value'): Promise<T[]> {
    const sizes = await this.rows<{ k: string; n: number }>(`SELECT ${key} AS k, length(CAST(${text} AS BLOB)) AS n FROM ${table} ORDER BY ${key}`);
    const out: T[] = [];
    for (let from = 0; from < sizes.length; ) {
      let to = from;
      for (let sum = sizes[from]!.n; to + 1 < sizes.length && sum + sizes[to + 1]!.n <= AT_ONCE; ) sum += sizes[++to]!.n;
      out.push(...(await this.rows<T>(`SELECT * FROM ${table} WHERE ${key} >= ?1 AND ${key} <= ?2 ORDER BY ${key}`, sizes[from]!.k, sizes[to]!.k)));
      from = to + 1;
    }
    return out;
  }
}

export function d1Notes(db: D1, author: string): OnlineNotes {
  return {
    async list(): Promise<OnlineNote[]> {
      const all = await db.all<{ path: string; text: string; readable: number; version: string; author: string }>('notes', 'path', 'text');
      return all.map((n) => ({ path: n.path, text: n.text, readable: n.readable === 1, version: n.version, by: n.author }));
    },
    async put(n, version) {
      if (Buffer.byteLength(n.text) > MAX_TEXT) throw new ToolError(`${n.path} is too large to go online: a note can be 900 KB.`);
      const row = [n.path, n.text, n.readable ? 1 : 0, author, Date.now()];
      const done = version === null ? await db.rows(SQL.addNote, ...row) : await db.rows(SQL.replaceNote, ...row, version);
      if (!done.length) throw new Moved(`${n.path} changed online.`);
    },
    async remove(path, version) {
      if (!(await db.rows(SQL.removeNote, path, version)).length) throw new Moved(`${path} changed online.`);
    },
  };
}
