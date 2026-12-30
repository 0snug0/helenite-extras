// The export file of an app's database (JSON lines: a header, then one row a line, each table's by id): what is in it,
// what a host could not take, the order its rows go in, and whether another export is the same.
import fs from 'node:fs';
import type { DbRow, DbValue } from '@helenite/db-gateway';

export interface Header { app: string; migration: number; tables: { name: string; columns: string[]; rows: number }[] }
interface Line { table: string; row: DbRow }

/** A row and, for the tables it points to, the ids it names. */
interface Place { at: number; length: number; id: string; needs: string[] }
export interface Ref { column: string; table: string }

export function readHeader(file: string): Promise<Header> {
  return lines(file).next().then(({ value }) => {
    const h = value ? JSON.parse(value.text) : null;
    if (h?.format !== 'helenite-app-database' || !Array.isArray(h.tables)) throw new Error('The export of the database cannot be read.');
    return h;
  });
}

/** By \n alone: Node's own reader also breaks a line at characters a row may hold. */
async function* lines(file: string): AsyncGenerator<{ text: string; at: number; length: number }, undefined> {
  let at = 0;
  let rest: Buffer = Buffer.alloc(0);
  const line = (b: Buffer) => {
    const l = { text: b.toString('utf8'), at, length: b.length };
    at += b.length + 1;
    return l;
  };
  for await (const chunk of fs.createReadStream(file, { highWaterMark: 1024 * 1024 }) as AsyncIterable<Buffer>) {
    let from = 0;
    for (let n: number; (n = chunk.indexOf(10, from)) >= 0; from = n + 1) {
      const part = chunk.subarray(from, n);
      yield line(rest.length ? Buffer.concat([rest, part]) : part);
      rest = Buffer.alloc(0);
    }
    if (from < chunk.length) rest = Buffer.concat([rest, chunk.subarray(from)]);
  }
  if (rest.length) yield line(rest);
  return undefined;
}
async function* rows(file: string): AsyncGenerator<Line & { at: number; length: number }, undefined> {
  let first = true;
  for await (const l of lines(file)) {
    if (!first && l.text) yield { ...(JSON.parse(l.text) as Line), at: l.at, length: l.length };
    first = false;
  }
  return undefined;
}

export interface Limits { rowBytes: number; /** Postgres keeps no NUL, and only what a column's type says. */ strict: boolean }
const says = (table: string, row: DbRow, what: string) => new Error(`${table}, row ${String(row.id)}: ${what} Change it in the app, then move again. Nothing was sent.`);

/** Throws at the first row the host could not keep as it is, and names it. */
export async function checkRows(file: string, types: Map<string, Map<string, string>>, limits: Limits): Promise<void> {
  for await (const { table, row, length } of rows(file)) {
    if (length > limits.rowBytes) throw says(table, row, `it is ${(length / 1e6).toFixed(1)} MB, and a row can be ${(limits.rowBytes / 1e6).toFixed(1)} MB there.`);
    for (const [column, v] of Object.entries(row)) {
      // JSON has no other numbers; one that was not finite was written as null.
      if (typeof v === 'string' && (v.includes('\0') || /\p{Surrogate}/u.test(v)) && limits.strict) throw says(table, row, `${column} has a character that Postgres cannot keep.`);
      const type = types.get(table)?.get(column);
      if (v === null || !limits.strict || !type) continue;
      if (type === 'bigint' && !Number.isInteger(v)) throw says(table, row, `${column} is ${JSON.stringify(v)}, which is not a whole number.`);
      if (type === 'double precision' && typeof v !== 'number') throw says(table, row, `${column} is ${JSON.stringify(v)}, which is not a number.`);
    }
  }
}

/** Tables with those they point to first. */
export function tableOrder(names: string[], refs: Map<string, Ref[]>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const visit = (t: string) => {
    if (seen.has(t)) return;
    seen.add(t);
    for (const r of refs.get(t) ?? []) if (names.includes(r.table)) visit(r.table);
    out.push(t);
  };
  names.forEach(visit);
  return out;
}

const PAGE = { rows: 500, bytes: 900_000 };

/**
 * Every row, in pages of one table, each after those it points to. A host looks at a page only once all of it is in, so
 * rows that point at each other are fine within one.
 */
export async function* pages(file: string, refs: Map<string, Ref[]>): AsyncGenerator<{ table: string; rows: DbRow[] }> {
  const header = await readHeader(file);
  const names = header.tables.map((t) => t.name);
  const places = new Map<string, Place[]>(names.map((n) => [n, []]));
  /** Tables that point to themselves. The others are in the right order once their tables are. */
  const own = new Map(names.map((n) => [n, (refs.get(n) ?? []).filter((r) => r.table === n).map((r) => r.column)]));
  for await (const { table, row, at, length } of rows(file)) {
    places.get(table)!.push({ at, length, id: String(row.id), needs: own.get(table)!.map((c) => row[c]).filter((v): v is string => typeof v === 'string') });
  }
  const order = tableOrder(names, refs);
  const behind = (t: string) => order.indexOf(t);
  for (const t of order) for (const r of refs.get(t) ?? []) if (names.includes(r.table) && behind(r.table) > behind(t)) throw new Error(`The tables ${t} and ${r.table} point at each other, which cannot be moved yet.`);
  const fd = fs.openSync(file, 'r');
  try {
    for (const table of order) {
      const list = own.get(table)!.length ? parentsFirst(places.get(table)!) : places.get(table)!;
      let page: DbRow[] = [];
      let bytes = 0;
      for (const p of list) {
        if (page.length && (page.length >= PAGE.rows || bytes + p.length > PAGE.bytes)) {
          yield { table, rows: page };
          page = [];
          bytes = 0;
        }
        const b = Buffer.alloc(p.length);
        fs.readSync(fd, b, 0, p.length, p.at);
        page.push((JSON.parse(b.toString('utf8')) as Line).row);
        bytes += p.length;
      }
      if (page.length) yield { table, rows: page };
    }
  } finally {
    fs.closeSync(fd);
  }
}

function parentsFirst(list: Place[]): Place[] {
  const by = new Map(list.map((p) => [p.id, p]));
  const out: Place[] = [];
  const seen = new Set<string>();
  // Not by calling itself: a chain can be as long as the table.
  for (const start of list) {
    const stack = [start];
    const on = new Set([start.id]);
    while (stack.length) {
      const p = stack.at(-1)!;
      const next = seen.has(p.id) ? undefined : p.needs.map((n) => by.get(n)).find((n) => n && !seen.has(n.id) && !on.has(n.id));
      if (next) (stack.push(next), on.add(next.id));
      else {
        stack.pop();
        on.delete(p.id);
        if (!seen.has(p.id)) out.push(p);
        seen.add(p.id);
      }
    }
  }
  return out;
}

/** Reads a table's rows in the order of their ids, a page at a time. */
export type Dump = (table: string, after: string | null) => Promise<{ rows: DbRow[]; more: boolean }>;

const same = (a: DbValue | undefined, b: DbValue | undefined) => a === b;

/** Compares every value there with the export, and throws at the first that differs, naming its table and row. */
export async function compare(file: string, dump: Dump, step: (done: number) => void): Promise<number> {
  const header = await readHeader(file);
  const differs = (table: string, id: unknown, what: string) => new Error(`${table}, row ${String(id)}, ${what}.`);
  let done = 0;
  let table = '';
  let there: AsyncGenerator<DbRow, undefined> | null = null;
  const finish = async () => {
    const extra = there ? (await there.next()).value : undefined;
    if (extra) throw differs(table, extra.id, 'is there and not here');
  };
  async function* read(t: string): AsyncGenerator<DbRow, undefined> {
    let after: string | null = null;
    for (let more = true; more; ) {
      const page = await dump(t, after);
      for (const r of page.rows) yield r;
      more = page.more && page.rows.length > 0;
      after = page.rows.length ? String(page.rows.at(-1)!.id) : after;
    }
    return undefined;
  }
  const left = new Set(header.tables.map((t) => t.name));
  for await (const { table: t, row } of rows(file)) {
    if (t !== table) {
      await finish();
      table = t;
      left.delete(t);
      there = read(t);
    }
    const other = (await there!.next()).value as DbRow | undefined;
    if (!other) throw differs(t, row.id, 'is here and not there');
    if (other.id !== row.id) throw differs(t, row.id, 'is not where it should be there');
    const column = Object.keys({ ...row, ...other }).find((c) => !same(row[c], other[c]));
    if (column) throw differs(t, row.id, `has another ${column} there`);
    if (++done % 500 === 0) step(done);
  }
  await finish();
  // Tables with no rows here must have none there.
  for (const t of left) {
    const extra = (await read(t).next()).value as DbRow | undefined;
    if (extra) throw differs(t, extra.id, 'is there and not here');
  }
  const expected = header.tables.reduce((n, t) => n + t.rows, 0);
  if (done !== expected) throw new Error(`The copy has ${done.toLocaleString('en')} rows, and the database ${expected.toLocaleString('en')}.`);
  return done;
}

/** An export read as the other side of a comparison. */
export function dumpOf(file: string): Dump {
  let source: AsyncGenerator<Line & { at: number; length: number }, undefined> | null = null;
  let held: Line | undefined;
  return async (table, after) => {
    if (after === null) {
      source = rows(file);
      held = undefined;
    }
    const out: DbRow[] = [];
    for (;;) {
      const next: Line | undefined = held ?? (await source!.next()).value;
      held = undefined;
      if (!next) return { rows: out, more: false };
      if (next.table !== table) {
        if (!out.length && after === null) continue;
        return { rows: out, more: false };
      }
      if (out.length >= 1_000) {
        held = next;
        return { rows: out, more: true };
      }
      out.push(next.row);
    }
  };
}
