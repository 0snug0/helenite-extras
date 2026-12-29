import type { App } from 'obsidian';
import type { MenuItemSpec } from 'helenite';
import type { BaseView } from '../file/base-file';
import type { Column, Row, Sort, Value } from '../store/rows';

/** What the table and the board ask of the view they are drawn in. */
export interface Host {
  app: App;
  kind: 'notes' | 'online';
  readOnly: boolean;
  view: BaseView;
  sort?: Sort;
  compact: boolean;
  /** Saves a cell. The row has the new value at once; what goes wrong is said and put back. */
  edit(row: Row, column: Column, value: Value): void;
  open(row: Row, newTab?: boolean): void;
  rowMenu(row: Row): MenuItemSpec[];
  headMenu(column: Column): MenuItemSpec[];
  sortBy(column: string): void;
  resize(column: string, width: number): void;
  /** While something is typed or dragged nothing is drawn again; `release` draws what waited. */
  hold(): void;
  release(): void;
}
