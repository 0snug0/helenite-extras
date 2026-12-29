// What can be done with one row, and deleting a base with its rows.
import type { App, TFile } from 'obsidian';
import { ui, type MenuItemSpec } from 'helenite';
import type { Row } from '../store/rows';

export interface RowActs {
  app: App;
  online: boolean;
  readOnly: boolean;
  name: string;
  open(newTab?: boolean): void;
  edit(): void;
  remove(): Promise<void>;
}

export function rowMenu(row: Row, a: RowActs): MenuItemSpec[] {
  const remove = () => void ui.confirm(a.app, {
    title: a.online ? 'Delete this row?' : 'Delete this note?',
    message: a.online ? `“${a.name}” is deleted from your Cloudflare database, for every computer. It cannot be brought back.` : `The note “${a.name}” goes to the trash, with its text.`,
    action: 'Delete',
    danger: true,
    onConfirm: a.remove,
  });
  if (a.online) {
    return [
      { title: a.readOnly ? 'Show row' : 'Edit row', icon: a.readOnly ? 'eye' : 'pencil', onClick: a.edit },
      ...(a.readOnly ? [] : ['separator' as const, { title: 'Delete row', icon: 'trash-2', danger: true, onClick: remove }]),
    ];
  }
  return [
    { title: 'Open note', icon: 'file-text', onClick: () => a.open() },
    { title: 'Open in new tab', icon: 'file-plus', onClick: () => a.open(true) },
    { title: 'Edit values', icon: 'pencil', onClick: a.edit },
    'separator',
    { title: 'Delete note', icon: 'trash-2', danger: true, onClick: remove },
  ];
}

export function deleteWithRows(app: App, file: TFile, count: number, remove: () => Promise<void>): Promise<boolean> {
  return ui.confirm(app, {
    title: 'Delete the rows too?',
    message: `This deletes ${file.name} and its ${count.toLocaleString()} ${count === 1 ? 'row' : 'rows'} in your Cloudflare database, for every computer. The rows cannot be brought back. To keep them, delete only the file.`,
    action: 'Delete file and rows',
    danger: true,
    onConfirm: remove,
  });
}
