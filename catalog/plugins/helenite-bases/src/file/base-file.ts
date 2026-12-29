// A .base or .table file: YAML, changed in place. Only the entry that is set is written; comments, order, quotes and
// everything this version does not read stay as they were.
import { isMap, isSeq, parseDocument, type Document, type YAMLMap, type YAMLSeq } from 'yaml';
import type { Column, ColumnType, Sort } from '../store/rows';
import { readFilter, type Filter } from './filter';

export type ViewKind = 'table' | 'board';

export interface BaseView {
  /** Its place in the file's `views`. Null for one the file does not hold. */
  at: number | null;
  kind: ViewKind;
  name: string;
  /** The columns shown, in order. */
  order: string[];
  sort: Sort[];
  group?: Sort;
  /** The groups to show, in order; null is the group with no value. */
  groupOrder?: (string | null)[];
  widths: Record<string, number>;
  limit?: number;
  filter: Filter;
}

const KINDS: Record<string, ViewKind> = { table: 'table', kanban: 'board' };
const TABLE = /^b_[0-9a-f]{16}$/;
const COLUMN = /^c_[0-9a-z]{8}$/;
const ONLINE_TYPES: ColumnType[] = ['text', 'number', 'checkbox', 'date', 'choice'];
export const isColumnId = (id: string): boolean => COLUMN.test(id);
export const isTableId = (id: string): boolean => TABLE.test(id);

type Plain = Record<string, any>;
const plain = (v: unknown): Plain => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Plain) : {});
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);

/** `status` is short for `note.status`. Online columns have ids of their own. */
export function columnId(raw: unknown): string {
  const id = String(raw);
  return /^(note|file|formula)\./.test(id) || COLUMN.test(id) ? id : `note.${id.replace(/^note\["(.+)"\]$/, '$1')}`;
}

function sortOf(raw: unknown): Sort | undefined {
  const s = plain(raw);
  return typeof s.property === 'string' ? { column: columnId(s.property), dir: /^desc/i.test(String(s.direction)) ? 'desc' : 'asc' } : undefined;
}

export class BaseFile {
  private doc: Document;
  private js: Plain;
  /** Lists level with their key (`views:` then `- type`), as some editors write them. */
  private flat: boolean;

  constructor(source: string) {
    this.flat = /^[ \t]*[^\s#-][^\n]*:[ \t]*\n-[ \t]/m.test(source);
    this.doc = parseDocument(source);
    if (this.doc.errors[0]) throw new Error(`This file is not valid YAML: ${this.doc.errors[0].message.split('\n')[0]}`);
    if (this.doc.contents && !isMap(this.doc.contents)) throw new Error('This file is not a base: it should start with named parts, such as "views:".');
    this.js = plain(this.doc.toJS());
  }

  toString(): string {
    // Lines are not re-wrapped, so what was not touched reads as before.
    return this.doc.toString({ lineWidth: 0, flowCollectionPadding: false, indentSeq: !this.flat });
  }

  get views(): BaseView[] {
    return list(this.js.views).flatMap((raw, at): BaseView[] => {
      const v = plain(raw);
      const kind = KINDS[String(v.type)];
      if (!kind) return [];
      const limit = Number(v.limit);
      return [{
        at,
        kind,
        name: typeof v.name === 'string' && v.name ? v.name : kind === 'table' ? 'Table' : 'Board',
        order: [...new Set(list(v.order).map(columnId))],
        sort: list(v.sort).flatMap((s) => sortOf(s) ?? []),
        group: sortOf(v.groupBy),
        groupOrder: Array.isArray(v.groupOrder) ? v.groupOrder.map((g: unknown) => (g === null ? null : String(g))) : undefined,
        widths: Object.fromEntries(Object.entries(plain(v.columnSize)).filter(([, w]) => typeof w === 'number' && w > 0).map(([k, w]) => [columnId(k), w as number])),
        limit: Number.isInteger(limit) && limit > 0 ? limit : undefined,
        filter: readFilter(v.filters),
      }];
    });
  }

  get filter(): Filter {
    return readFilter(this.js.filters);
  }

  /** What a column is called, for the ones the file names. */
  displayName(id: string): string | undefined {
    const all = plain(this.js.properties);
    const own = all[id] ?? (id.startsWith('note.') ? all[id.slice(5)] : undefined);
    return typeof plain(own).displayName === 'string' ? plain(own).displayName : undefined;
  }

  /** The parts that are kept and not drawn, in words. */
  get notDrawn(): string[] {
    const out: string[] = [];
    const formulas = Object.keys(plain(this.js.formulas));
    if (formulas.length) out.push(`formulas (${formulas.join(', ')})`);
    const views = list(this.js.views);
    for (const v of views.map(plain)) if (!KINDS[String(v.type)]) out.push(`the ${v.type ?? 'unnamed'} view${v.name ? ` “${v.name}”` : ''}`);
    if (this.js.summaries || views.some((v) => plain(v).summaries)) out.push('summaries');
    const known = new Set(['filters', 'formulas', 'properties', 'summaries', 'views', 'online', 'columns']);
    for (const key of Object.keys(this.js)) if (!known.has(key)) out.push(`“${key}”`);
    return out;
  }

  /** Where an online base keeps its rows, and its columns. Ids that this plugin did not make are refused: they go into SQL. */
  get online(): { account: string; table: string; columns: Column[] } | null {
    const o = plain(this.js.online);
    if (!TABLE.test(String(o.table))) return null;
    const columns = list(this.js.columns).map(plain).filter((c) => COLUMN.test(String(c.id)));
    return {
      account: String(o.account ?? ''),
      table: o.table,
      columns: [...new Map(columns.map((c): [string, Column] => [c.id, {
        id: c.id,
        name: String(c.name ?? 'Unnamed'),
        type: ONLINE_TYPES.includes(c.type) ? c.type : 'text',
        ...(c.type === 'choice' ? { options: list(c.options).map(String) } : {}),
        editable: true,
      }])).values()],
    };
  }

  private changed(): void {
    this.js = plain(this.doc.toJS());
  }

  private viewNode(at: number): YAMLMap {
    return this.doc.getIn(['views', at], true) as YAMLMap;
  }

  setOrder(at: number, order: string[]): void {
    const node = this.viewNode(at);
    // An entry that stays keeps the spelling the file gave it.
    const spelt = new Map(list(plain(node.toJS(this.doc)).order).map((raw) => [columnId(raw), raw]));
    node.set('order', this.doc.createNode(order.map((id) => spelt.get(id) ?? id)));
    this.changed();
  }

  setWidth(at: number, id: string, width: number): void {
    const node = this.viewNode(at);
    const sizes = node.get('columnSize', true);
    if (isMap(sizes)) {
      const key = Object.keys(plain(sizes.toJS(this.doc))).find((k) => columnId(k) === id) ?? id;
      sizes.set(key, width);
    } else node.set('columnSize', this.doc.createNode({ [id]: width }));
    this.changed();
  }

  /** Sets the column a board has its lanes by. */
  setGroup(at: number, column: string): void {
    const node = this.viewNode(at);
    node.set('groupBy', this.doc.createNode({ property: column, direction: 'ASC' }));
    node.delete('groupOrder');
    this.changed();
  }

  /** Adds a table or board to a file that has none. */
  addView(kind: ViewKind, group: string | undefined, order: string[]): void {
    if (!isSeq(this.doc.get('views', true))) this.doc.set('views', this.doc.createNode([]));
    (this.doc.get('views', true) as unknown as YAMLSeq).add(this.doc.createNode({
      type: kind === 'board' ? 'kanban' : 'table',
      name: kind === 'board' ? 'Board' : 'Table',
      ...(group ? { groupBy: { property: group, direction: 'ASC' } } : {}),
      order,
    }));
    this.changed();
  }

  setColumns(columns: Column[]): void {
    this.doc.set('columns', this.doc.createNode(columns.map((c) => ({ id: c.id, name: c.name, type: c.type, ...(c.options ? { options: c.options } : {}) }))));
    this.changed();
  }

  /** Takes a column out of every view. */
  forget(id: string): void {
    list(this.js.views).forEach((raw, at) => {
      const v = plain(raw);
      if (list(v.order).some((x) => columnId(x) === id)) this.setOrder(at, list(v.order).map(columnId).filter((x) => x !== id));
      if (sortOf(v.groupBy)?.column === id) this.viewNode(at).delete('groupBy');
      if (list(v.sort).some((s) => sortOf(s)?.column === id)) this.viewNode(at).delete('sort');
    });
    this.changed();
  }

  /** Shows a new column, where there is a list of the ones shown. */
  show(id: string): void {
    list(this.js.views).forEach((raw, at) => {
      if (KINDS[String(plain(raw).type)]) this.setOrder(at, [...list(plain(raw).order).map(columnId), id]);
    });
  }
}

/** A new base over notes: the notes of a folder, or of the whole project. */
export function newBase(folder: string, properties: string[]): string {
  const filters = folder ? `filters:\n  and:\n    - ${JSON.stringify(`file.inFolder(${JSON.stringify(folder)})`)}\n` : '';
  const doc = parseDocument('views: []');
  doc.set('views', doc.createNode([{ type: 'table', name: 'Table', order: ['file.name', ...properties.map((p) => (/^(note|file|formula)\./.test(p) ? `note.${p}` : p))] }]));
  return `${filters}${doc.toString({ lineWidth: 0 })}`;
}

export const newId = (kind: 'b' | 'c'): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `${kind}_${Array.from(bytes, (b) => (kind === 'b' ? b.toString(16).padStart(2, '0') : (b % 36).toString(36))).join('')}`;
};

/** A new online base. It says where the rows are; it holds none, and no token. */
export function newTable(account: string): { source: string; table: string; columns: Column[] } {
  const table = newId('b');
  const columns: Column[] = [
    { id: newId('c'), name: 'Name', type: 'text', editable: true },
    { id: newId('c'), name: 'Status', type: 'choice', options: ['To do', 'Doing', 'Done'], editable: true },
  ];
  const order = columns.map((c) => c.id);
  const file = new BaseFile('# The rows of this base are kept online, in your own Cloudflare database. This file holds none of them.\nonline: {}\n');
  file['doc'].set('online', file['doc'].createNode({ provider: 'cloudflare', account, table }));
  file.setColumns(columns);
  file['doc'].set('views', file['doc'].createNode([
    { type: 'table', name: 'Table', order },
    { type: 'kanban', name: 'Board', groupBy: { property: columns[1]!.id, direction: 'ASC' }, order: [...order] },
  ]));
  return { source: file.toString(), table, columns };
}
