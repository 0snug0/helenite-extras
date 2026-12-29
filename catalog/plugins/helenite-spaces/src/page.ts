// What a space shows, as plain data: the view draws it, and draws again only when it has changed.
import type { Tone } from 'helenite';

export interface Item {
  /** Unique in the page: a path or a ticket id. */
  key: string;
  type: 'folder' | 'file' | 'ticket';
  title: string;
  sub?: string;
  /** A small label after the title, such as a file's ending. */
  tag?: string;
  icon?: string;
  iconLabel?: string;
  iconTone?: Tone;
  /** How deep it is in the tree. */
  depth?: number;
  open?: boolean;
}

export interface Page {
  items: Item[];
  /** A line above the list, such as a filter that is not read. */
  note?: string;
  /** Shown in place of an empty list. */
  empty?: string;
  /** What it showed is gone or not known: offers Edit. */
  broken?: boolean;
  /** There are more than are listed. */
  more?: boolean;
  /** Whether + can make a note here. */
  canAdd?: boolean;
}

export const broken = (empty: string): Page => ({ items: [], empty, broken: true });
