// CSV in and out (RFC 4180): quotes, commas and line breaks inside a cell, with either line ending.
import { isEmpty, text, type Column, type ColumnType, type Row, type Value } from './store/rows';

/** The cells of each line. Reads commas, or semicolons or tabs when the first line has more of those. */
export function parseCsv(source: string): string[][] {
  const s = source.replace(/^\uFEFF/, '');
  const head = s.slice(0, /\r?\n/.exec(s)?.index ?? s.length).replace(/"(?:[^"]|"")*"/g, '');
  const mark = [',', ';', '\t'].map((c) => ({ c, n: head.split(c).length })).sort((a, b) => b.n - a.n)[0]!.c;
  const out: string[][] = [];
  let line: string[] = [];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    line.push(cell);
    cell = '';
  };
  const endLine = () => {
    endCell();
    // A blank line is not a row.
    if (line.length > 1 || line[0]) out.push(line);
    line = [];
  };
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === mark) endCell();
    else if (c === '\n' || (c === '\r' && s[i + 1] === '\n')) {
      if (c === '\r') i++;
      endLine();
    } else cell += c;
  }
  if (quoted) throw new Error('A quote in this CSV is never closed.');
  if (cell || line.length) endLine();
  return out;
}

const quote = (v: string): string => (/[",;\t\r\n]|^\s|\s$/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function toCsv(columns: Column[], rows: Row[]): string {
  const lines = [columns.map((c) => quote(c.name)), ...rows.map((r) => columns.map((c) => quote(text(r.values[c.id]))))];
  return `${lines.map((l) => l.join(',')).join('\r\n')}\r\n`;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const NUMBER = /^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/;
const TRUTH = /^(true|false)$/i;

/** The type of a column that is new, from what is in it. A number that starts with 0, such as a postcode, is text. */
export function guessType(values: string[]): ColumnType {
  const filled = values.map((v) => v.trim()).filter(Boolean);
  if (!filled.length) return 'text';
  if (filled.every((v) => NUMBER.test(v) && !/^-?0\d/.test(v) && v.replace(/\D/g, '').length <= 15)) return 'number';
  if (filled.every((v) => DATE.test(v))) return 'date';
  if (filled.every((v) => TRUTH.test(v))) return 'checkbox';
  return 'text';
}

/** A cell as its column keeps it. One that does not fit the type stays as the text it was: nothing is lost. */
export function fromCell(cell: string, type: ColumnType): Value {
  const t = cell.trim();
  if (!t) return null;
  if (type === 'number') return NUMBER.test(t) ? Number(t.replace(/,/g, '')) : t;
  if (type === 'checkbox') return /^(true|yes|1|x)$/i.test(t) ? true : /^(false|no|0)$/i.test(t) ? false : t;
  return cell;
}

export interface Plan {
  /** For each column of the CSV, the base's own or a new one. */
  columns: Column[];
  added: Column[];
  rows: Record<string, Value>[];
}

/** What bringing a CSV in would write. Columns go by name; one the base does not have is added. */
export function planCsv(lines: string[][], have: Column[], newId: () => string): Plan {
  const [head, ...body] = lines;
  if (!head?.some((h) => h.trim()) || !body.length) throw new Error('This CSV has no rows under its first line, which names the columns.');
  const free = new Map(have.map((c) => [c.name.trim().toLowerCase(), c]));
  const width = Math.max(head.length, ...body.map((l) => l.length));
  const added: Column[] = [];
  const columns = Array.from({ length: width }, (_, i): Column => {
    const name = head[i]?.trim() || `Column ${i + 1}`;
    const own = free.get(name.toLowerCase());
    if (own) {
      free.delete(name.toLowerCase());
      return own;
    }
    const made: Column = { id: newId(), name, type: guessType(body.map((l) => l[i] ?? '')), editable: true };
    added.push(made);
    return made;
  });
  const rows = body.map((l) => {
    const row: Record<string, Value> = {};
    columns.forEach((c, i) => {
      const v = fromCell(l[i] ?? '', c.type);
      if (!isEmpty(v)) row[c.id] = v;
    });
    return row;
  });
  return { columns, added, rows };
}
