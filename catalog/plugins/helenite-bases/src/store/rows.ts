// What a base shows, wherever its rows live. The view knows only this file; notes.ts and d1.ts are the two stores behind it.

export type Value = string | number | boolean | null | Value[] | { [key: string]: Value };

export type ColumnType = 'text' | 'number' | 'checkbox' | 'date' | 'choice' | 'list' | 'formula' | 'object';

export interface Column {
  /** `file.name`, `note.status` or `formula.x` over notes; a made-up `c_…` online. */
  id: string;
  name: string;
  type: ColumnType;
  /** The values of a choice, in order. */
  options?: string[];
  /** False for what this version shows but cannot write, such as a file's date. */
  editable: boolean;
}

export interface Row {
  id: string;
  /** What an edit must find unchanged. */
  version: number;
  values: Record<string, Value>;
}

export interface Sort {
  column: string;
  dir: 'asc' | 'desc';
}

export interface Query {
  search: string;
  /** The column whose groups the rows come in. */
  group?: Sort;
  sort: Sort[];
  /** Rows already read; the next page starts after them. */
  after: Row[];
  size: number;
}

export interface Page {
  rows: Row[];
  more: boolean;
  /** Rows that match, and rows in all. Not known on a later page. */
  matching?: number;
  all?: number;
}

export interface Store {
  readonly kind: 'notes' | 'online';
  read(q: Query): Promise<Page>;
  /** Writes one cell and gives the row back as it is now. Throws `Stale` when the row changed since it was read. */
  set(row: Row, column: Column, value: Value): Promise<Row>;
  add(values: Record<string, Value>): Promise<Row>;
  remove(row: Row): Promise<void>;
}

/** The row is not as it was read: nothing was written. */
export class Stale extends Error {
  constructor(readonly mine: Value, readonly column: Column, /** Null when the row was deleted. */ readonly now: Row | null) {
    super('This row changed since you read it.');
  }
}

export const isEmpty = (v: Value | undefined): boolean => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

/** A value as text, for a cell, a CSV and the search. */
export function text(v: Value | undefined): string {
  if (v === undefined || v === null) return '';
  if (Array.isArray(v)) return v.map(text).join(', ');
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
}

export const sameValue = (a: Value | undefined, b: Value | undefined): boolean => (isEmpty(a) && isEmpty(b)) || JSON.stringify(a) === JSON.stringify(b);

/** What was typed, as the column keeps it. Throws with what to type instead. `was` is the value it replaces. */
export function parseTyped(typed: string, column: Column, was?: Value): Value {
  const t = typed.trim();
  if (!t) return null;
  if (column.type === 'number') {
    const n = Number(t.replace(/(?<=\d),(?=\d{3}(\D|$))/g, ''));
    if (!Number.isFinite(n)) throw new Error(`${column.name} takes a number.`);
    return n;
  }
  if (column.type === 'checkbox') return /^(true|yes|1|x)$/i.test(t);
  if (column.type === 'list') return t.split(',').map((s) => s.trim()).filter(Boolean);
  // A number among texts stays a number.
  if (typeof was === 'number' && /^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return t;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Orders two values one way; empty ones are last both ways. */
export function compare(a: Value | undefined, b: Value | undefined, dir: Sort['dir'] = 'asc', options?: string[]): number {
  if (isEmpty(a) || isEmpty(b)) return Number(isEmpty(a)) - Number(isEmpty(b));
  const turn = dir === 'asc' ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return (a - b) * turn;
  if (options) {
    const at = (v: Value | undefined) => (options.includes(text(v)) ? options.indexOf(text(v)) : options.length);
    if (at(a) !== at(b)) return (at(a) - at(b)) * turn;
  }
  return collator.compare(text(a), text(b)) * turn;
}

/** Searches and orders rows held in memory, as a store does its own. */
export function arrange(rows: Row[], q: Pick<Query, 'search' | 'group' | 'sort'>, columns: Column[]): Row[] {
  const word = q.search.trim().toLowerCase();
  const found = word ? rows.filter((r) => columns.some((c) => c.type !== 'checkbox' && c.type !== 'formula' && text(r.values[c.id]).toLowerCase().includes(word))) : [...rows];
  const by = [...(q.group ? [q.group] : []), ...q.sort];
  const options = new Map(columns.map((c) => [c.id, c.options]));
  if (by.length) {
    found.sort((a, b) => {
      for (const s of by) {
        const d = compare(a.values[s.column], b.values[s.column], s.dir, options.get(s.column));
        if (d) return d;
      }
      return 0;
    });
  }
  return found;
}
