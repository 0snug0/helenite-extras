// Which columns show and, online, what they are; and the column a board has its lanes by.
import type { App } from 'obsidian';
import { ui, type MenuItemSpec } from 'helenite';
import { newId, type BaseFile } from '../file/base-file';
import type { Model } from '../model';
import { MOST_COLUMNS, type D1Store } from '../store/d1';
import type { Column } from '../store/rows';
import { columnForm, pickColumns } from './dialogs';

export interface ColumnHost {
  app: App;
  /** Null over notes. */
  online: D1Store | null;
  readOnly: boolean;
  /** What the view shows now. */
  now(): Model;
  change(fn: (base: BaseFile) => void): Promise<void>;
}

/** A view the file does not hold is added to it with the first thing set on it. */
function setOrder(base: BaseFile, model: Model, order: string[]): void {
  if (model.view.at !== null) base.setOrder(model.view.at, order);
  else base.addView(model.view.kind, model.view.group?.column, order);
}

async function add(h: ColumnHost): Promise<Column | null> {
  const have = h.now().columns;
  if (h.online) {
    if (have.length >= MOST_COLUMNS) {
      ui.notice(`An online base holds ${MOST_COLUMNS} columns.`, { kind: 'error' });
      return null;
    }
    const got = await columnForm(h.app, null, have.map((c) => c.name));
    if (!got) return null;
    const column: Column = { ...got, id: newId('c'), editable: true };
    try {
      await h.online.addColumn(column);
    } catch (e) {
      ui.notice(`The column was not added. ${(e as Error).message}`, { kind: 'error' });
      return null;
    }
    await h.change((b) => b.setColumns([...b.online!.columns, column]));
    return column;
  }
  const name = await ui.prompt(h.app, { title: 'Add a property', label: 'Property', action: 'Add', validate: (v) => (v.trim() ? null : 'Enter a name.') });
  if (!name) return null;
  const id = `note.${name.trim()}`;
  return h.now().possible().find((c) => c.id.toLowerCase() === id.toLowerCase()) ?? { id, name: name.trim(), type: 'text', editable: true };
}

async function edit(h: ColumnHost, c: Column): Promise<void> {
  const got = await columnForm(h.app, c, h.now().columns.map((x) => x.name));
  if (!got) return;
  await h.change((b) => b.setColumns(b.online!.columns.map((x) => (x.id === c.id ? { ...got, id: c.id, editable: true } : x))));
}

async function remove(h: ColumnHost, c: Column): Promise<boolean> {
  return ui.confirm(h.app, {
    title: `Delete ${c.name}?`,
    message: `The column and what is in it are deleted from your Cloudflare database, for every computer. To only stop showing it, hide it.`,
    action: 'Delete',
    danger: true,
    onConfirm: async () => {
      await h.online!.dropColumn(c);
      await h.change((b) => {
        b.forget(c.id);
        b.setColumns(b.online!.columns.filter((x) => x.id !== c.id));
      });
    },
  });
}

export async function chooseColumns(h: ColumnHost): Promise<void> {
  const model = h.now();
  const changes = h.online && !h.readOnly;
  const got = await pickColumns(h.app, {
    columns: model.possible(),
    shown: model.view.order,
    addLabel: h.online ? 'Add a column' : 'Add a property',
    add: () => add(h),
    ...(changes ? {
      menu: (c: Column, redraw: (columns: Column[]) => void) => [
        { title: 'Edit', icon: 'pencil', onClick: () => void edit(h, c).then(() => redraw(h.now().possible())) },
        ...(h.now().columns.length > 1 ? [{ title: 'Delete', icon: 'trash-2', danger: true, onClick: () => void remove(h, c).then((gone) => gone && redraw(h.now().possible())) }] : []),
      ],
    } : {}),
  });
  if (got) await h.change((b) => setOrder(b, h.now(), got));
}

/** For a heading: move, hide, and online edit or delete. */
export function columnMenu(h: ColumnHost, c: Column): MenuItemSpec[] {
  const { order } = h.now().view;
  const at = order.indexOf(c.id);
  const move = (by: number) => {
    const next = [...order];
    next.splice(at, 1);
    next.splice(at + by, 0, c.id);
    void h.change((b) => setOrder(b, h.now(), next));
  };
  const items: MenuItemSpec[] = [
    { title: 'Move left', icon: 'arrow-left', disabled: at <= 0, onClick: () => move(-1) },
    { title: 'Move right', icon: 'arrow-right', disabled: at < 0 || at === order.length - 1, onClick: () => move(1) },
    { title: 'Hide', icon: 'eye-off', disabled: order.length < 2, onClick: () => void h.change((b) => setOrder(b, h.now(), order.filter((x) => x !== c.id))) },
  ];
  if (h.online && !h.readOnly) {
    items.push('separator', { title: 'Edit column', icon: 'pencil', onClick: () => void edit(h, c) });
    if (h.now().columns.length > 1) items.push({ title: 'Delete column', icon: 'trash-2', danger: true, onClick: () => void remove(h, c) });
  }
  return items;
}

/** Picks the column a board has its lanes by. */
export async function groupMenu(h: ColumnHost): Promise<void> {
  const model = h.now();
  const fit = model.possible().filter((c) => ['choice', 'text', 'checkbox', 'number', 'date'].includes(c.type) && !['file.name', 'file.basename', 'file.path'].includes(c.id));
  if (!fit.length) return void ui.notice('There is no column to group by. Add one first, such as a Status with choices.');
  const got = await ui.choose(h.app, { title: 'Group by', options: fit.map((c) => ({ value: c.id, text: c.name })) });
  if (got) await h.change((b) => (model.view.at === null ? b.addView('board', got, model.view.order) : b.setGroup(model.view.at, got)));
}
