// The Spaces pane: a header, the lists side by side in a strip that scrolls and snaps, and an icon for each space. The
// picked space is view state, so Back and Forward walk the spaces and a restart opens on the same one.
import { ItemView, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui, type MenuItemSpec } from 'helenite';
import { PageList, type ItemHost } from './list';
import type { Page } from './page';
import type { Space } from './spaces';

export const VIEW_TYPE = 'helenite-spaces';

export interface SpacesHost extends ItemHost {
  spaces(): readonly Space[];
  page(space: Space, size: number): Page | Promise<Page>;
  add(space: Space): void;
  create(): void;
  edit(space: Space): void;
  /** What a right-click on a space's icon offers. */
  spaceMenu(space: Space): MenuItemSpec[];
}

interface Parts {
  name: HTMLElement;
  add: HTMLElement;
  track: HTMLElement;
  dots: HTMLElement;
  lists: Map<string, PageList>;
}

export class SpacesView extends ItemView {
  /** The picked space. The strip may be on its way to it. */
  private space: string | undefined;
  /** Where it was in the list, for when it is deleted. */
  private at = 0;
  private parts: Parts | null = null;
  private drawn = '';
  /** The strip's width when it was last put in place: another one means it was resized or hidden, not swiped. */
  private width = 0;
  /** The space a click or a command is scrolling to; the ones it passes are not named. */
  private target: string | undefined;
  private arrive: number | undefined;
  private sizes: ResizeObserver | undefined;

  constructor(leaf: WorkspaceLeaf, private host: SpacesHost) {
    super(leaf);
    // A note opened from here goes to another tab, also while this pane is in the main area.
    this.navigation = false;
  }

  getViewType(): string {
    return VIEW_TYPE;
  }
  getDisplayText(): string {
    return 'Spaces';
  }
  getIcon(): string {
    return 'layers';
  }

  current(): string | undefined {
    return this.space ?? this.host.spaces()[0]?.id;
  }

  getState(): Record<string, unknown> {
    const space = this.current();
    return space ? { space } : {};
  }

  async setState(state: any, result: ViewStateResult): Promise<void> {
    // The first one is where a restart left off: it is there at once.
    const opened = this.space !== undefined;
    if (typeof state?.space === 'string') this.space = state.space;
    if (this.parts) this.moveTo(opened);
    else this.draw();
    result.history = true;
    await super.setState(state, result);
  }

  async onOpen(): Promise<void> {
    this.contentEl.addClass('spaces-view');
    this.drawn = '';
    this.draw();
  }

  async onClose(): Promise<void> {
    window.clearTimeout(this.arrive);
    this.sizes?.disconnect();
    this.parts = null;
  }

  onResize(): void {
    if (this.parts && this.wide() !== this.width) this.moveTo(false);
  }

  /** The strip's width, not rounded as `clientWidth` is: over many spaces the parts of a pixel add up. */
  private wide(): number {
    return this.parts?.track.getBoundingClientRect().width ?? 0;
  }

  /** Sideways in this pane is for the spaces, at the first and last one too, never Back or Forward. */
  blocksSwipe(): boolean {
    return this.host.spaces().length > 1;
  }

  /** Shows a space as a step that Back undoes. */
  go(id: string): void {
    if (id !== this.current()) void this.leaf.setViewState({ type: VIEW_TYPE, state: { space: id } });
  }

  /** Draws what changed: everything when the spaces did, else the lists near the one that shows. */
  draw(): void {
    const spaces = this.host.spaces();
    if (this.space && !spaces.some((s) => s.id === this.space)) this.space = spaces[Math.min(this.at, spaces.length - 1)]?.id;
    const now = JSON.stringify(spaces.map((s) => [s.id, s.name, s.icon, s.kind, s.source]));
    if (now !== this.drawn) {
      this.drawn = now;
      this.build(spaces);
    }
    this.fill();
  }

  private build(spaces: readonly Space[]): void {
    const was = this.parts;
    const dotsLeft = was?.dots.scrollLeft ?? 0;
    const tops = new Map([...(was?.lists ?? [])].map(([id, list]) => [id, list.scrollTop]));
    const focused = (this.contentEl.ownerDocument.activeElement as HTMLElement | null)?.closest<HTMLElement>('.spaces-dots [data-space]')?.dataset.space;
    this.sizes?.disconnect();
    this.contentEl.empty();
    this.parts = null;
    this.target = undefined;
    if (!spaces.length) {
      const box = this.contentEl.createDiv({ cls: 'spaces-none' });
      ui.emptyState(box, 'No spaces yet.', { variant: 'pane' });
      ui.button(box, { text: 'New space', icon: 'plus', onClick: () => this.host.create() });
      return;
    }

    const top = this.contentEl.createDiv({ cls: 'spaces-top' });
    const name = top.createDiv({ cls: 'spaces-name' });
    ui.moreButton(top, () => [
      { title: 'New space', icon: 'plus', onClick: () => this.host.create() },
      { title: 'Edit this space', icon: 'pencil', onClick: () => this.withCurrent((s) => this.host.edit(s)) },
    ], 'More');
    const add = ui.button(top, { variant: 'icon', icon: 'plus', label: 'New note in this space', onClick: () => this.withCurrent((s) => this.host.add(s)) }).el;
    const track = this.contentEl.createDiv({ cls: 'spaces-track' });
    const dots = this.contentEl.createDiv({ cls: 'spaces-dots', attr: { role: 'tablist', 'aria-label': 'Spaces' } });
    const lists = new Map<string, PageList>();
    for (const space of spaces) {
      const el = track.createDiv({ cls: 'spaces-page', attr: { role: 'tabpanel', 'aria-label': space.name } });
      lists.set(space.id, new PageList(el, space, this.host, tops.get(space.id) ?? 0, () => this.header()));
      this.drawDot(dots, space);
    }
    this.parts = { name, add, track, dots, lists };
    track.addEventListener('scroll', () => this.scrolled(), { passive: true });
    track.addEventListener('scrollend', () => this.settled());
    // Fingers on the strip take over from a click that is still on its way.
    track.addEventListener('wheel', (e) => { if (e.deltaX) this.target = undefined; }, { passive: true });
    dots.addEventListener('keydown', (e) => this.dotKey(e));
    this.sizes = new ResizeObserver(() => this.onResize());
    this.sizes.observe(track);
    this.moveTo(false);
    dots.scrollLeft = dotsLeft;
    this.showDot();
    if (focused) this.dot(focused)?.focus({ preventScroll: true });
  }

  private drawDot(dots: HTMLElement, space: Space): void {
    const { el } = ui.button(dots, { variant: 'icon', icon: space.icon, label: space.name, onClick: () => this.go(space.id) });
    el.dataset.space = space.id;
    el.setAttribute('role', 'tab');
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      ui.menu(this.host.spaceMenu(space), e);
    });
  }

  private dot(id: string): HTMLElement | null {
    return this.parts?.dots.querySelector<HTMLElement>(`[data-space="${CSS.escape(id)}"]`) ?? null;
  }

  private dotKey(e: KeyboardEvent): void {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const spaces = this.host.spaces();
    const next = by && spaces[spaces.findIndex((s) => s.id === this.showing()) + by];
    if (!next) return;
    e.preventDefault();
    this.go(next.id);
    this.dot(next.id)?.focus({ preventScroll: true });
  }

  private withCurrent(run: (space: Space) => void): void {
    const space = this.host.spaces().find((s) => s.id === this.showing());
    if (space) run(space);
  }

  private index(id: string | undefined): number {
    return Math.max(0, this.host.spaces().findIndex((s) => s.id === id));
  }

  /** The space the strip shows most of. */
  private nearest(): string | undefined {
    const { track } = this.parts!;
    return this.host.spaces()[Math.round(track.scrollLeft / this.wide())]?.id;
  }

  /** The space the header names: the one under the fingers while they move. */
  private showing(): string | undefined {
    return this.target ?? (this.wide() ? this.nearest() : undefined) ?? this.current();
  }

  /** Puts the strip on the picked space. */
  private moveTo(smooth: boolean): void {
    const { track } = this.parts!;
    this.at = this.index(this.current());
    this.width = this.wide();
    if (this.width) {
      const left = this.at * this.width;
      const calm = track.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.target = undefined;
      if (Math.abs(track.scrollLeft - left) >= 1) {
        this.target = smooth && !calm ? this.current() : undefined;
        track.scrollTo({ left, behavior: this.target ? 'smooth' : 'instant' });
        window.clearTimeout(this.arrive);
        if (this.target) this.arrive = window.setTimeout(() => this.arrived(), 1000);
      }
    }
    this.header();
    this.showDot();
    this.fill();
  }

  /** A move that something cut short, such as a list that was redrawn, still ends on its space. */
  private arrived(): void {
    if (this.parts && this.target) this.moveTo(false);
  }

  private scrolled(): void {
    if (!this.parts || this.wide() !== this.width || !this.width) return;
    this.header();
    this.fill();
  }

  /** The strip came to rest. Where it did is the picked space. */
  private settled(): void {
    if (!this.parts || !this.width || this.wide() !== this.width) return;
    const id = this.nearest();
    // The end of an earlier move, while a click is still on its way.
    if (this.target && this.target !== id) return;
    this.target = undefined;
    // It can stop a few pixels short when a list is drawn on the way.
    if (id === this.current()) return this.moveTo(false);
    this.header();
    this.showDot();
    if (id) this.go(id);
  }

  private header(): void {
    if (!this.parts) return;
    const { name, add, dots, lists } = this.parts;
    const id = this.showing();
    const space = this.host.spaces().find((s) => s.id === id);
    if (!space) return;
    name.setText(space.name);
    name.title = space.source ? `${space.name}\n${space.source}` : space.name;
    add.hidden = !lists.get(space.id)?.canAdd;
    for (const el of Array.from(dots.querySelectorAll<HTMLElement>('[data-space]'))) {
      const on = el.dataset.space === id;
      el.toggleClass('is-active', on);
      el.setAttribute('aria-selected', String(on));
      el.tabIndex = on ? 0 : -1;
    }
    // The lists beside it are not reached with Tab.
    for (const [key, list] of lists) list.el.inert = key !== id;
  }

  /** Keeps the picked icon in sight, without moving anything around the row. */
  private showDot(): void {
    const id = this.showing();
    const el = id ? this.dot(id) : null;
    const dots = this.parts?.dots;
    if (!el || !dots) return;
    const box = dots.getBoundingClientRect();
    const own = el.getBoundingClientRect();
    if (own.left < box.left) dots.scrollLeft -= box.left - own.left + own.width;
    else if (own.right > box.right) dots.scrollLeft += own.right - box.right + own.width;
  }

  /** Reads the lists that show or are one swipe away. The rest wait until they are near. */
  private fill(): void {
    if (!this.parts) return;
    const { track, lists } = this.parts;
    const at = this.width ? track.scrollLeft / this.width : this.at;
    const near = new Set([Math.floor(at) - 1, Math.floor(at), Math.ceil(at), Math.ceil(at) + 1, this.at]);
    [...lists.values()].forEach((list, i) => {
      if (near.has(i)) list.read();
    });
  }

  /** Marks the note that is open. */
  markActive(path: string | undefined): void {
    for (const list of this.parts?.lists.values() ?? []) list.markActive(path);
  }
}
