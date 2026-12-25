// The text of a table: which lines are one, where each cell is, and what is given to the renderer. Plain functions.

export interface Cell {
  /** Where its text starts and ends in the row. An empty cell has both at the place to type. */
  from: number;
  to: number;
}

export interface Table {
  from: number;
  to: number;
  text: string;
}

export interface Lines {
  readonly lines: number;
  line(n: number): { from: number; to: number; text: string };
}

const SPACE = /[ \t]/;
/** Starts a block of its own, which ends a table above it. */
const OTHER = /^\s*(?:[-*+]\s|\d+[.)]\s|>|#{1,6}\s|```|~~~)/;
const LIST = /^\s*(?:[-*+]|\d+[.)])\s/;
const INDENTED = /^(?: {4}| {0,3}\t)/;

/** Splits a row at its pipes, as the renderer does: `\|` is text, also in code, and a pipe in code without it splits. */
export function cellsOf(row: string): Cell[] {
  const pipes: number[] = [];
  for (let i = 0; i < row.length; i++) {
    if (row[i] === '\\') i++;
    else if (row[i] === '|') pipes.push(i);
  }
  const cells: Cell[] = [];
  const edges = [-1, ...pipes, row.length];
  for (let i = 0; i + 1 < edges.length; i++) {
    const start = edges[i]! + 1;
    const end = edges[i + 1]!;
    let from = start;
    let to = end;
    while (from < to && SPACE.test(row[from]!)) from++;
    while (to > from && SPACE.test(row[to - 1]!)) to--;
    if (from < to) cells.push({ from, to });
    // Nothing before the first pipe or after the last one is the row's edge, not a cell.
    else if (i > 0 && i + 2 < edges.length) cells.push({ from: Math.min(start + 1, end), to: Math.min(start + 1, end) });
  }
  return cells;
}

/** An indented line is code, unless it belongs to a list item above it. */
function isCode(doc: Lines, n: number): boolean {
  if (!INDENTED.test(doc.line(n).text)) return false;
  for (let above = n - 1; above > 0; above--) {
    const { text } = doc.line(above);
    if (LIST.test(text)) return false;
    if (text.trim() && !/^\s/.test(text)) return true;
  }
  return true;
}

/** `rowAt` gives a line's place in its table (0 is the head), or -1 when the editor does not mark it as a table's row. */
export function findTables(doc: Lines, rowAt: (n: number) => number): Table[] {
  const tables: Table[] = [];
  for (let n = 1; n < doc.lines; n++) {
    if (rowAt(n) !== 0 || rowAt(n + 1) !== 1) continue;
    let end = n + 1;
    while (end < doc.lines && rowAt(end + 1) > 1 && !OTHER.test(doc.line(end + 1).text)) end++;
    const head = doc.line(n);
    const heads = cellsOf(head.text).length;
    if (heads && heads === cellsOf(doc.line(n + 1).text).length && !OTHER.test(head.text) && !isCode(doc, n)) {
      const text = Array.from({ length: end - n + 1 }, (_, i) => doc.line(n + i).text).join('\n');
      tables.push({ from: head.from, to: doc.line(end).to, text });
    }
    n = end;
  }
  return tables;
}

/** Stands in an empty cell: the renderer leaves out a cell with nothing in it, and the next ones move to the left. */
export const EMPTY = '\u200b';

/** The table as given to the renderer: every row from the edge, with all its cells. */
export function drawable(text: string): string {
  const rows = text.split('\n').map((row) => cellsOf(row).map((c) => row.slice(c.from, c.to) || EMPTY));
  const width = rows[0]!.length;
  return rows.map((row) => `| ${[...row, ...Array<string>(Math.max(0, width - row.length)).fill(EMPTY)].join(' | ')} |`).join('\n');
}

/** Where in the table's text the cursor goes for a drawn cell: the end of its text. `row` 0 is the head. */
export function placeOf(text: string, row: number, col: number): number {
  const rows = text.split('\n');
  const n = Math.min(row === 0 ? 0 : row + 1, rows.length - 1);
  const line = rows[n]!;
  const start = rows.slice(0, n).reduce((sum, r) => sum + r.length + 1, 0);
  // A cell the row does not have is drawn empty: the end of the row is where it would be written.
  return start + (cellsOf(line)[col]?.to ?? line.length);
}
