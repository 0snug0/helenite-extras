// The Tags pane. The open tag is the view's state, so the tab's Back and Forward walk it.
import { ItemView, setIcon, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import type { TagIndex, TaggedNote } from './index';
import { rows, type Sort } from './tree';

/** Helenite's own `openTagPane` opens the view of this type. */
export const VIEW_TYPE = 'tag';

/** How many of a tag's notes are listed before "more". */
const PAGE = 100;

export interface TagsHost {
  index(): TagIndex;
  sort(): Sort;
  toggleSort(): void;
  /** The text of each of these lines, or '' where it cannot be read. */
  lines(notes: readonly TaggedNote[]): Promise<string[]>;
  openNote(note: TaggedNote, e: MouseEvent): Promise<void>;
}

export class TagsView extends ItemView {
  private tag = '';
  private filter = '';
  private limit = PAGE;
  private drawn = '';
  private reading = 0;
  private list: HTMLElement | null = null;
  private search: HTMLInputElement | null = null;
  private sortButton: ReturnType<typeof ui.button> | null = null;
  /** The open row is scrolled into view at the next draw. */
  private reveal = false;

  constructor(leaf: WorkspaceLeaf, private host: TagsHost) {
    super(leaf);
    this.navigation = false;
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Tags';
  }
  getIcon(): string {
    return 'tags';
  }

  getState(): Record<string, unknown> {
    return { tag: this.tag };
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const tag = (state as { tag?: unknown } | null)?.tag;
    if (typeof tag === 'string' && tag.toLowerCase() !== this.tag) {
      this.tag = tag.toLowerCase();
      this.limit = PAGE;
      result.history = true;
      await this.draw();
    }
  }

  async onOpen(): Promise<void> {
    const el = this.contentEl;
    el.empty();
    el.addClass('tags-view');
    const head = el.createDiv({ cls: 'tags-head' });
    this.search = ui.searchInput(head, {
      placeholder: 'Filter tags',
      onSearch: (q) => {
        this.filter = q;
        void this.draw();
      },
    });
    this.search.setAttribute('aria-label', 'Filter tags');
    this.sortButton = ui.button(head, { variant: 'icon', icon: 'arrow-down-wide-narrow', label: 'Sort', onClick: () => this.host.toggleSort() });
    this.list = el.createDiv({ cls: 'tags-list' });
    await this.draw();
  }

  /** Brings the open tag into view, with no filter hiding it. */
  async showOpen(): Promise<void> {
    if (this.filter && this.search) this.search.value = this.filter = '';
    this.reveal = true;
    this.drawn = '';
    await this.draw();
  }

  /** Redraws the rows when what they show has changed, keeping the scroll and the keyboard's place. */
  async draw(): Promise<void> {
    const list = this.list;
    if (!list) return;
    const reading = ++this.reading;
    const index = this.host.index();
    const sort = this.host.sort();
    const shown = rows(index, sort, this.filter);
    const open = shown.some((r) => r.tag.key === this.tag) ? index.get(this.tag)! : null;
    const notes = open?.notes.slice(0, this.limit) ?? [];
    const texts = await this.host.lines(notes);
    // A newer draw has started: this one is out of date.
    if (reading !== this.reading) return;
    const now = JSON.stringify([sort, this.filter, this.tag, this.limit, shown.map((r) => [r.tag.name, r.tag.notes.length]), notes, texts]);
    if (now === this.drawn) return;
    this.drawn = now;

    const label = sort === 'count' ? 'Sort: most used first' : 'Sort: A to Z';
    this.sortButton!.el.setAttribute('aria-label', label);
    setIcon(this.sortButton!.el, sort === 'count' ? 'arrow-down-wide-narrow' : 'arrow-down-a-z');

    const scroll = list.scrollTop;
    const focusables = () => Array.from(list.querySelectorAll<HTMLElement>('.hel-list-row, button'));
    const focused = focusables().indexOf(list.ownerDocument.activeElement as HTMLElement);
    list.empty();
    let openRow: HTMLElement | null = null;
    if (!shown.length) ui.emptyState(list, index.size ? 'No tags match.' : 'No tags yet. Type # and a word in a note.');
    for (const { tag, depth } of shown) {
      const isOpen = tag === open;
      const row = ui.listRow(list, {
        title: `#${tag.name}`,
        icon: isOpen ? 'chevron-down' : 'chevron-right',
        meta: String(tag.notes.length),
        active: isOpen,
        onClick: () => void this.go(isOpen ? '' : tag.key),
      });
      row.setAttribute('aria-expanded', String(isOpen));
      row.style.setProperty('--tags-depth', String(depth));
      if (!isOpen) continue;
      openRow = row;
      notes.forEach((note, i) => {
        const sub = note.lines.length ? texts[i] || undefined : 'In properties';
        const item = ui.listRow(list, { title: note.name, sub, tooltip: sub ? `${note.name}\n${sub}` : note.name, onClick: (e) => void this.host.openNote(note, e) });
        item.style.setProperty('--tags-depth', String(depth + 1));
        item.addClass('tags-note');
      });
      const left = tag.notes.length - notes.length;
      if (left > 0) {
        ui.button(list, {
          text: `${left} more`,
          icon: 'chevron-down',
          onClick: () => {
            this.limit += PAGE;
            void this.draw();
          },
        });
      }
    }
    list.scrollTop = scroll;
    if (focused >= 0) {
      const next = focusables();
      next[Math.min(focused, next.length - 1)]?.focus({ preventScroll: true });
    }
    if (this.reveal && openRow) {
      this.reveal = false;
      openRow.scrollIntoView({ block: 'nearest' });
    }
  }

  private async go(tag: string): Promise<void> {
    await this.leaf.setViewState({ type: VIEW_TYPE, state: { tag }, active: true });
  }
}
