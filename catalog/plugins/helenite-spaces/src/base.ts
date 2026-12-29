// A base space: the notes the first view of a .base file finds, in its order. Read with the Bases plugin's own code; the
// file is never written.
import type { App } from 'obsidian';
import { BaseFile } from '../../helenite-bases/src/file/base-file';
import { NoteStore } from '../../helenite-bases/src/store/notes';
import { isEmpty, text, type Column, type Row, type Value } from '../../helenite-bases/src/store/rows';
import { broken, type Item, type Page } from './page';

const NAMES = new Set(['file.name', 'file.basename']);

function open(app: App, source: string): { base: BaseFile; columns: Column[]; store: NoteStore; view: BaseFile['views'][number] | undefined } {
  const base = new BaseFile(source);
  if (base.online) throw new Error('Its rows are kept online, and a space shows notes.');
  const view = base.views[0];
  // Formulas are not worked out, so they are not among the two.
  const columns = (view?.order ?? []).filter((id) => !NAMES.has(id) && !id.startsWith('formula.')).slice(0, 2)
    .map((id): Column => ({ id, name: base.displayName(id) ?? id.replace(/^(note|file)\./, ''), type: 'text', editable: false }));
  // The columns it is sorted by are read too.
  const sorted = (view?.sort ?? []).filter((s) => !columns.some((c) => c.id === s.column)).map((s): Column => ({ id: s.column, name: s.column, type: 'text', editable: false }));
  const store = new NoteStore(app, { filters: [base.filter, ...(view ? [view.filter] : [])], columns: () => [...columns, ...sorted], limit: view?.limit });
  return { base, columns, store, view };
}

/** A value as it reads in a line: a link by its name, a tick by its column. */
export function shownValue(value: Value | undefined, column: string): string {
  if (isEmpty(value) || value === false) return '';
  if (value === true) return column;
  return text(value).replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2');
}

function rowItem(row: Row, columns: Column[]): Item {
  const sub = columns.map((c) => shownValue(row.values[c.id], c.name)).filter(Boolean).join(' · ');
  const name = text(row.values['file.name']).replace(/\.md$/, '');
  return { key: row.id, type: 'file', title: name, ...(sub ? { sub } : {}) };
}

export async function basePage(app: App, source: string, name: string, size: number): Promise<Page> {
  let it: ReturnType<typeof open>;
  try {
    it = open(app, source);
  } catch (e) {
    return broken(`${name} cannot be shown. ${e instanceof Error ? e.message : String(e)}`);
  }
  const { base, columns, store, view } = it;
  const { rows, more } = await store.read({ search: '', sort: view?.sort ?? [], after: [], size });
  const unread = [...base.filter.unknown, ...(view?.filter.unknown ?? [])];
  return {
    items: rows.map((r) => rowItem(r, columns)),
    more,
    canAdd: true,
    empty: `No notes in ${name} yet. Add one with +.`,
    ...(unread.length ? { note: `Not read, so there may be more notes here than in the base: ${unread.join('; ')}` } : {}),
  };
}

/** Makes a note with what the base's filters ask of it, so the space shows it. Gives its path. */
export async function addToBase(app: App, source: string): Promise<string> {
  return (await open(app, source).store.add({})).id;
}
