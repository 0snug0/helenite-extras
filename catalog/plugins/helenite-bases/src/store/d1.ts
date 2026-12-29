// A base's rows in Cloudflare D1: one table for each base. Table and column names are ones this plugin made (checked when
// the file is read, and again here); everything typed goes as a value.
import { isColumnId, isTableId } from '../file/base-file';
import { CloudError, type Cloud } from './cloudflare';
import { Stale, text, type Column, type Page, type Query, type Row, type Sort, type Store, type Value } from './rows';

/** One cell, so a page of rows stays well under what one answer may hold. */
const LONGEST = 100_000;
/** D1 takes 100 columns; three are the plugin's. */
export const MOST_COLUMNS = 97;
/** One request while bringing rows in: well under the 2 MB one value may have. */
const AT_ONCE = { rows: 500, bytes: 1_000_000 };

type Raw = Record<string, any> & { id: number; v: number };

export interface OnlineBase {
  table: string;
  columns: () => Column[];
}

export class D1Store implements Store {
  readonly kind = 'online';

  constructor(private cloud: Cloud, private base: OnlineBase) {
    if (!isTableId(base.table)) throw new Error('This base names no table of its own.');
  }

  private get columns(): Column[] {
    return this.base.columns().filter((c) => isColumnId(c.id));
  }
  private get fields(): string {
    return ['id', 'v', ...this.columns.map((c) => c.id)].join(', ');
  }

  private row(raw: Raw): Row {
    return { id: String(raw.id), version: raw.v, values: Object.fromEntries(this.columns.map((c) => [c.id, c.type === 'checkbox' && (raw[c.id] === 1 || raw[c.id] === 0) ? raw[c.id] === 1 : (raw[c.id] ?? null)])) };
  }

  private fit(value: Value): Value {
    if (text(value).length > LONGEST) throw new Error('This is too long for one cell: it can hold 100,000 characters.');
    return Array.isArray(value) ? text(value) : value;
  }

  /** A column added on another computer, or one whose table is not up to date yet, is added here and the query runs again. */
  private async run<T>(sql: () => string, values?: unknown): Promise<T[]> {
    try {
      return await this.cloud.query<T>(sql(), values);
    } catch (e) {
      if (!/no such column|has no column/i.test((e as Error).message) || !(await this.addMissing())) throw e;
      return this.cloud.query<T>(sql(), values);
    }
  }

  private async addMissing(): Promise<boolean> {
    const have = new Set((await this.cloud.query<{ name: string }>(`PRAGMA table_info(${this.base.table})`)).map((c) => c.name));
    const missing = this.columns.filter((c) => !have.has(c.id));
    for (const c of missing) await this.addColumn(c);
    return missing.length > 0;
  }

  async create(): Promise<void> {
    const columns = this.columns.map((c) => `, ${c.id}`).join('');
    // Columns have no SQL type, so a value comes back as it went in.
    await this.cloud.query(`CREATE TABLE IF NOT EXISTS ${this.base.table} (id INTEGER PRIMARY KEY, v INTEGER NOT NULL DEFAULT 1, at TEXT${columns})`, undefined, { make: true, again: true });
  }

  async addColumn(column: Column): Promise<void> {
    if (!isColumnId(column.id)) throw new Error('This column has no id of its own.');
    try {
      await this.cloud.query(`ALTER TABLE ${this.base.table} ADD COLUMN ${column.id}`);
    } catch (e) {
      if (!/duplicate column/i.test((e as Error).message)) throw e;
    }
  }

  async dropColumn(column: Column): Promise<void> {
    if (!isColumnId(column.id)) throw new Error('This column has no id of its own.');
    try {
      await this.cloud.query(`ALTER TABLE ${this.base.table} DROP COLUMN ${column.id}`);
    } catch (e) {
      if (!/no such column/i.test((e as Error).message)) throw e;
    }
  }

  /** Deletes the rows of this base for good. */
  async drop(): Promise<void> {
    try {
      await this.cloud.query(`DROP TABLE IF EXISTS ${this.base.table}`, undefined, { again: true });
    } catch (e) {
      if (!(e instanceof CloudError && e.trouble === 'gone')) throw e;
    }
  }

  private order(by: Sort[]): string {
    const one = (s: Sort): string[] => {
      const c = this.columns.find((x) => x.id === s.column);
      if (!c) return [];
      // A choice sorts in the order of its values, which are typed text: by their place, never written into the query.
      const place = c.options ? [`(SELECT key FROM json_each(?1, '$.options.${c.id}') WHERE value = ${c.id}) ${s.dir} NULLS LAST`] : [];
      return [`(${c.id} IS NULL OR ${c.id} = '')`, ...place, `${c.id} COLLATE NOCASE ${s.dir}`];
    };
    return [...by.flatMap(one), 'id DESC'].join(', ');
  }

  /**
   * One page. D1 counts every row it looks at, so a page in the base's own order starts at the last row read; only a
   * sorted or filtered one looks at them all.
   */
  async read(q: Query): Promise<Page> {
    const by = [...(q.group ? [q.group] : []), ...q.sort].filter((s) => this.columns.some((c) => c.id === s.column));
    const words = this.columns.filter((c) => c.type !== 'checkbox');
    const search = q.search.trim() && words.length ? q.search.trim() : '';
    const first = !q.after.length;
    const plain = !by.length && !search;
    const values = {
      search: search.replace(/[A-Z]/g, (c) => c.toLowerCase()),
      last: plain && !first ? Number(q.after.at(-1)!.id) : null,
      options: Object.fromEntries(this.columns.filter((c) => c.options).map((c) => [c.id, c.options])),
    };
    const sql = (): string => {
      const where = [
        // LIKE takes 50 bytes at most in D1.
        ...(search ? [`instr(lower(concat_ws(char(10), ${words.map((c) => c.id).join(', ')})), json_extract(?1, '$.search')) > 0`] : []),
        ...(values.last !== null ? [`id < json_extract(?1, '$.last')`] : []),
      ];
      return `SELECT ${this.fields}${first ? ', count(*) OVER () AS matching' : ''} FROM ${this.base.table}${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY ${this.order(by)} LIMIT ${q.size + 1}${plain || first ? '' : ` OFFSET ${q.after.length}`}`;
    };
    const got = await this.run<Raw & { matching?: number }>(sql, values);
    const matching = first ? (got[0]?.matching ?? 0) : undefined;
    return { rows: got.slice(0, q.size).map((r) => this.row(r)), more: got.length > q.size, matching, all: search ? undefined : matching };
  }

  async count(): Promise<number> {
    return (await this.cloud.query<{ n: number }>(`SELECT count(*) AS n FROM ${this.base.table}`))[0]?.n ?? 0;
  }

  async set(row: Row, column: Column, value: Value): Promise<Row> {
    if (!isColumnId(column.id)) throw new Error('This column has no id of its own.');
    const values = { id: Number(row.id), v: row.version, value: this.fit(value), at: new Date().toISOString() };
    const [done] = await this.run<Raw>(() => `UPDATE ${this.base.table} SET ${column.id} = json_extract(?1, '$.value'), v = v + 1, at = json_extract(?1, '$.at') WHERE id = json_extract(?1, '$.id') AND v = json_extract(?1, '$.v') RETURNING ${this.fields}`, values);
    if (done) return this.row(done);
    const [now] = await this.run<Raw>(() => `SELECT ${this.fields} FROM ${this.base.table} WHERE id = json_extract(?1, '$.id')`, values);
    throw new Stale(value, column, now ? this.row(now) : null);
  }

  private insert(returning: boolean): string {
    const columns = this.columns;
    return `INSERT INTO ${this.base.table} (id, v, at${columns.map((c) => `, ${c.id}`).join('')}) SELECT json_extract(value, '$.id'), 1, json_extract(value, '$.at')${columns.map((c) => `, json_extract(value, '$.${c.id}')`).join('')} FROM json_each(?1)${returning ? ` RETURNING ${this.fields}` : ''}`;
  }

  async add(values: Record<string, Value>): Promise<Row> {
    const row = { id: null, at: new Date().toISOString(), ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, this.fit(v)])) };
    const [done] = await this.run<Raw>(() => this.insert(true), [row]);
    if (!done) throw new Error('Cloudflare did not say that the row was written.');
    return this.row(done);
  }

  async remove(row: Row): Promise<void> {
    const values = { id: Number(row.id), v: row.version };
    const done = await this.cloud.query(`DELETE FROM ${this.base.table} WHERE id = json_extract(?1, '$.id') AND v = json_extract(?1, '$.v') RETURNING id`, values);
    if (done.length) return;
    const [now] = await this.run<Raw>(() => `SELECT ${this.fields} FROM ${this.base.table} WHERE id = json_extract(?1, '$.id')`, values);
    if (now) throw new Error('This row changed on another computer, so it was not deleted. Refresh to see it as it is now.');
  }

  /**
   * Adds many rows, so that they read from the top in the order given. Each has its id before it is sent: after a stop,
   * `from` goes on where it was, and a row whose answer was lost is not written twice.
   */
  async addMany(rows: Record<string, Value>[], o: { start?: BringIn; progress?: (written: number) => void } = {}): Promise<void> {
    const at = new Date().toISOString();
    const job = o.start ?? { top: null, written: 0 };
    if (job.top === null) job.top = Number((await this.run<{ n: number | null }>(() => `SELECT max(id) AS n FROM ${this.base.table}`))[0]?.n ?? 0) + rows.length;
    else {
      const [low] = await this.cloud.query<{ n: number | null }>(`SELECT min(id) AS n FROM ${this.base.table} WHERE id > json_extract(?1, '$[0]') AND id <= json_extract(?1, '$[1]')`, [job.top - rows.length, job.top]);
      job.written = low?.n ? job.top - low.n + 1 : 0;
    }
    while (job.written < rows.length) {
      const part: object[] = [];
      for (let bytes = 0; part.length < AT_ONCE.rows && job.written + part.length < rows.length; ) {
        const n = job.written + part.length;
        const one = { id: job.top - n, at, ...Object.fromEntries(Object.entries(rows[n]!).map(([k, v]) => [k, this.fit(v)])) };
        bytes += Buffer.byteLength(JSON.stringify(one));
        if (part.length && bytes > AT_ONCE.bytes) break;
        part.push(one);
      }
      await this.run(() => this.insert(false), part);
      job.written += part.length;
      o.progress?.(job.written);
    }
  }
}

/** How far a bring-in came. */
export interface BringIn {
  top: number | null;
  written: number;
}
