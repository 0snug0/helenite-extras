// What a view shows of a file: its views, the columns with their types, and the store behind them.
import type { App } from 'obsidian';
import type { BaseFile, BaseView } from './file/base-file';
import { readFilter } from './file/filter';
import { FILE_COLUMNS, NoteStore } from './store/notes';
import { type Column, type Sort } from './store/rows';

/** The view picked: the place of one in the file, or the first table or board. */
export type Picked = string | undefined;

const first = <T>(list: T[], test: (x: T) => boolean): T | undefined => list.find(test);
/** A property people sort their work by. */
const STATUS = /^(status|state|stage|phase|progress)$/i;
/** More lanes than this do not make a board. */
const LANES = 8;

function pickView(views: BaseView[], picked: Picked, fallback: () => string[], group: (order: string[]) => Sort | undefined): BaseView {
  const table = first(views, (v) => v.kind === 'table') ?? { at: null, kind: 'table', name: 'Table', order: fallback(), sort: [], widths: {}, filter: readFilter(undefined) };
  const board = first(views, (v) => v.kind === 'board') ?? { ...table, at: null, kind: 'board', name: 'Board', group: group(table.order), groupOrder: undefined, limit: undefined };
  if (picked === 'table') return table;
  if (picked === 'board') return board;
  return first(views, (v) => String(v.at) === picked) ?? views[0] ?? table;
}

export interface Model {
  view: BaseView;
  views: BaseView[];
  columns: Column[];
  /** The columns the view shows. */
  shown: Column[];
  /** Every column that could be shown. */
  possible: () => Column[];
}

export function notesModel(app: App, base: BaseFile, picked: Picked): Model & { store: NoteStore } {
  const views = base.views;
  const filters = [base.filter];
  const all = new NoteStore(app, { filters, columns: () => [] });
  const key = (id: string) => id.slice(5);
  const lanes = (order: string[]): Sort | undefined => {
    const texts = order.filter((id) => id.startsWith('note.') && all.typeOf(key(id)) === 'text');
    const named = first([...texts, ...all.propertyNames().map((p) => `note.${p}`)], (id) => STATUS.test(key(id)));
    const few = (id: string) => {
      const n = all.valuesOf(key(id)).length;
      return n > 0 && n <= LANES;
    };
    const id = named ?? first(texts, few);
    return id ? { column: id, dir: 'asc' } : undefined;
  };
  const view = pickView(views, picked, () => ['file.name', ...all.propertyNames().slice(0, 4).map((p) => `note.${p}`)], lanes);
  if (!view.order.length) view.order = ['file.name'];
  const store = new NoteStore(app, { filters: [...filters, view.filter], columns: () => columns, limit: view.limit });
  const choices = new Set([...views.filter((v) => v.kind === 'board').map((v) => v.group?.column), view.kind === 'board' ? view.group?.column : lanes(view.order)?.column]);
  const make = (id: string): Column => {
    const name = base.displayName(id);
    if (id.startsWith('file.')) return { id, name: name ?? FILE_COLUMNS[id]?.name ?? id.slice(5), type: FILE_COLUMNS[id]?.type ?? 'formula', editable: false };
    if (id.startsWith('formula.')) return { id, name: name ?? id.slice(8), type: 'formula', editable: false };
    const type = all.typeOf(key(id));
    if (type === 'text' && choices.has(id)) return { id, name: name ?? key(id), type: 'choice', options: all.valuesOf(key(id)), editable: true };
    return { id, name: name ?? key(id), type, editable: type !== 'object' };
  };
  const ids = [...new Set([...view.order, ...(view.group ? [view.group.column] : []), ...view.sort.map((s) => s.column)])];
  const columns = ids.map(make);
  const formulas = views.flatMap((v) => v.order).filter((id) => id.startsWith('formula.'));
  return {
    view,
    views,
    columns,
    store,
    shown: view.order.map((id) => columns.find((c) => c.id === id)!),
    possible: () => [...new Set([...view.order, 'file.name', ...all.propertyNames().map((p) => `note.${p}`), ...formulas, ...Object.keys(FILE_COLUMNS)])].map((id) => columns.find((c) => c.id === id) ?? make(id)),
  };
}

export function onlineModel(base: BaseFile, picked: Picked): Model {
  const columns = base.online?.columns ?? [];
  const known = (id: string) => columns.some((c) => c.id === id);
  const lanes = (): Sort | undefined => {
    const c = first(columns, (x) => x.type === 'choice');
    return c && { column: c.id, dir: 'asc' };
  };
  const views = base.views.map((v) => ({ ...v, order: v.order.filter(known), sort: v.sort.filter((s) => known(s.column)), group: v.group && known(v.group.column) ? v.group : v.kind === 'board' ? lanes() : undefined }));
  const view = pickView(views, picked, () => columns.map((c) => c.id), lanes);
  if (!view.order.length) view.order = columns.map((c) => c.id);
  return { view, views, columns, shown: view.order.map((id) => columns.find((c) => c.id === id)!), possible: () => columns };
}

/** In a narrow pane: the name and the one column that says most. */
export function narrow(shown: Column[], board?: Column): Column[] {
  const name = first(shown, (c) => c.id === 'file.name') ?? shown[0];
  if (!name) return [];
  const rest = shown.filter((c) => c !== name);
  const second = first(rest, (c) => c.type === 'choice') ?? first(rest, (c) => c.id === board?.id) ?? rest[0];
  return second ? [name, second] : [name];
}

/** The lanes of a board, or the groups of a table, in order. Null is the one with no value. */
export function groupsOf(view: BaseView, column: Column, present: (string | null)[]): (string | null)[] {
  if (view.groupOrder) return view.groupOrder;
  const options = [...(column.options ?? [])];
  for (const p of present) if (p !== null && !options.includes(p)) options.push(p);
  if (view.group?.dir === 'desc') options.reverse();
  return [...options, ...(present.includes(null) ? [null] : [])];
}
