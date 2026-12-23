// The Outline pane. It has one screen, which follows the note you are in, so there is nothing for Back to walk.
import { ItemView, setTooltip, type WorkspaceLeaf } from 'obsidian';
import { ui, type TocHandle } from 'helenite';
import type { Entry } from './headings';

/** Helenite's own `openOutline` opens the view of this type. */
export const VIEW_TYPE = 'outline';

export interface OutlineHost {
  /** The note's headings, or null when no note has been opened. */
  list(): readonly Entry[] | null;
  /** The entry at the top of the note, or -1. */
  active(): number;
  go(id: string): void;
  refresh(): void;
}

export class OutlineView extends ItemView {
  private toc: TocHandle | null = null;
  private drawn: string | null = null;
  private folded = false;

  constructor(leaf: WorkspaceLeaf, private host: OutlineHost) {
    super(leaf);
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Outline';
  }
  getIcon(): string {
    return 'list-tree';
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('outline-view');
    this.drawn = null;
    this.draw();
    this.host.refresh();
  }

  /** Draws the list again when it changed, keeping the pane's own scroll. */
  draw(): void {
    const list = this.host.list();
    const key = JSON.stringify(list && list.map((e) => [e.level, e.text]));
    if (key === this.drawn) return this.mark();
    this.drawn = key;
    const el = this.contentEl;
    if (!list?.length) {
      this.toc = null;
      el.empty();
      ui.emptyState(el, list ? 'No headings in this note.' : 'Open a note to see its headings.');
      return;
    }
    const items = list.map((e) => ({ id: e.id, text: e.text, level: e.level }));
    const scroller = () => el.querySelector<HTMLElement>('.hel-toc-list');
    const scroll = scroller()?.scrollTop ?? 0;
    // Where the keyboard was, so a redraw does not lose its place.
    const focused = (el.ownerDocument.activeElement as HTMLElement | null)?.closest<HTMLElement>('.hel-toc-item')?.dataset.id;
    if (this.toc) this.toc.setItems(items);
    else {
      el.empty();
      this.toc = ui.toc(el, {
        items,
        title: 'Outline',
        collapsed: this.folded,
        onCollapse: (folded) => {
          this.folded = folded;
          this.toc?.setCollapsed(folded);
        },
        onSelect: (id) => this.host.go(id),
      });
    }
    el.querySelectorAll<HTMLElement>('.hel-toc-item').forEach((row, i) => setTooltip(row, list[i]!.text));
    this.mark();
    const now = scroller();
    if (now) now.scrollTop = scroll;
    if (focused !== undefined) el.querySelector<HTMLElement>(`.hel-toc-item[data-id="${focused}"]`)?.focus({ preventScroll: true });
  }

  /** Moves the mark. Nothing is done when it has not moved, so a list scrolled by hand stays put. */
  mark(): void {
    const at = this.host.active();
    const id = at < 0 ? null : String(at);
    const marked = this.contentEl.querySelector<HTMLElement>('.hel-toc-item.is-active')?.dataset.id ?? null;
    if (id !== marked) this.toc?.setActive(id);
  }
}
