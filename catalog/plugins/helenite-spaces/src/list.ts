// One space's list. It is drawn again only when what it shows has changed, and keeps its place and focus.
import { ui } from 'helenite';
import type { Item, Page } from './page';
import type { Space } from './spaces';

export interface ItemHost {
  page(space: Space, size: number): Page | Promise<Page>;
  edit(space: Space): void;
  activePath(): string | undefined;
  /** A click: opens a note or a ticket, opens or closes a folder. */
  pick(space: Space, item: Item, e: MouseEvent): void;
  itemMenu(item: Item, e: MouseEvent): void;
}

const SIZE = 200;

export class PageList {
  private page: Page | null = null;
  private drawn = '';
  private size = SIZE;
  private turn = 0;

  constructor(readonly el: HTMLElement, private space: Space, private host: ItemHost, private top: number, private changed: () => void) {}

  get canAdd(): boolean {
    return !!this.page?.canAdd;
  }

  get scrollTop(): number {
    return this.page ? this.el.scrollTop : this.top;
  }

  read(): void {
    const turn = ++this.turn;
    const got = this.host.page(this.space, this.size);
    if (!(got instanceof Promise)) return this.show(got);
    got.then(
      (page) => { if (turn === this.turn) this.show(page); },
      (e: unknown) => console.error(`[spaces] could not read ${this.space.name}`, e),
    );
  }

  private show(page: Page): void {
    const now = JSON.stringify(page);
    if (now === this.drawn) return;
    const top = this.scrollTop;
    const active = this.el.ownerDocument.activeElement as HTMLElement | null;
    const focus = active && this.el.contains(active) ? active.dataset.key : undefined;
    this.drawn = now;
    this.page = page;
    this.draw(page);
    this.el.scrollTop = top;
    if (focus) this.rows().find((r) => r.dataset.key === focus)?.focus({ preventScroll: true });
    this.changed();
  }

  private rows(): HTMLElement[] {
    return Array.from(this.el.querySelectorAll<HTMLElement>('[data-key]'));
  }

  private draw(page: Page): void {
    this.el.empty();
    if (page.note) this.el.createDiv({ cls: 'spaces-note', text: page.note });
    if (!page.items.length) {
      ui.emptyState(this.el.createDiv({ cls: 'spaces-empty' }), page.empty ?? 'Nothing here yet.', { variant: 'pane' });
      if (page.broken) ui.button(this.el.createDiv({ cls: 'spaces-fix' }), { text: 'Edit', icon: 'pencil', onClick: () => this.host.edit(this.space) });
      return;
    }
    for (const item of page.items) this.drawItem(item);
    if (page.more) {
      ui.button(this.el.createDiv({ cls: 'spaces-fix' }), {
        text: 'Show more',
        onClick: () => {
          this.size += SIZE;
          this.read();
        },
      });
    }
    this.markActive(this.host.activePath());
  }

  private drawItem(item: Item): void {
    const row = ui.listRow(this.el, {
      title: item.title,
      tooltip: item.sub ? `${item.title}\n${item.sub}` : item.title,
      sub: item.sub,
      tag: item.tag,
      icon: item.icon,
      iconLabel: item.iconLabel,
      iconTone: item.iconTone,
      onClick: (e) => this.host.pick(this.space, item, e),
    });
    row.dataset.key = item.key;
    if (item.depth) row.style.setProperty('--spaces-depth', String(item.depth));
    if (item.type === 'folder') row.setAttribute('aria-expanded', String(!!item.open));
    if (item.type === 'ticket') return;
    row.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.host.itemMenu(item, e);
    });
    if (item.type === 'file') row.addEventListener('auxclick', (e) => { if (e.button === 1) this.host.pick(this.space, item, e); });
  }

  markActive(path: string | undefined): void {
    for (const row of this.rows()) row.toggleClass('is-active', row.dataset.key === path);
  }
}
