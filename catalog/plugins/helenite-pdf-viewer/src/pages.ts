// The pages of one PDF in a scroller. Only pages near the screen have elements and pictures.
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { Layout, type Size } from './layout';
import type { LinkTarget } from './links';
import { PageBox } from './page';
import { clampZoom, stepZoom, type Place, type ViewPlace } from './place';
import { isSelected, watchSelection } from './select';
import type { Texts } from './texts';

const PAD = 16;
const GAP = 12;
/** The pictures are drawn again when the zoom has been still for this long. */
const SETTLE = 150;
/** Sizes are read this many pages at a time. */
const BATCH = 40;

export interface PagesEvents {
  go(target: LinkTarget): void;
  tooltip(el: HTMLElement, text: string): void;
  /** The place, the zoom or the main page changed. */
  onMove(): void;
  /** Pages came or went, or their text did. */
  onText(): void;
}

export class Pages {
  readonly el: HTMLElement;
  place: ViewPlace;
  private sheet: HTMLElement;
  private sizes: Size[];
  private layout: Layout | null = null;
  private boxes = new Map<number, PageBox>();
  private coming = new Set<number>();
  /** Where the scroller was last put from here: a scroll to anywhere else is the user's. */
  private set = -1;
  private drawing = false;
  private settling = 0;
  private frame = 0;
  private stop = new AbortController();
  private resized: ResizeObserver;
  private firstDrawn!: () => void;
  /** The pages on screen are drawn. */
  readonly drawn = new Promise<void>((done) => (this.firstDrawn = done));

  private constructor(parent: HTMLElement, private doc: PDFDocumentProxy, texts: Texts, size: Size, place: ViewPlace, private on: PagesEvents) {
    this.place = place;
    this.sizes = Array.from({ length: doc.numPages }, () => size);
    this.el = parent.createDiv({ cls: 'pdf-viewer-scroller', attr: { tabindex: '0' } });
    this.sheet = this.el.createDiv({ cls: 'pdf-viewer-sheet' });
    const { signal } = this.stop;
    this.el.addEventListener('scroll', () => this.scrolled(), { signal, passive: true });
    this.el.addEventListener('wheel', (e) => this.wheel(e), { signal, passive: false });
    watchSelection(this.el, texts, signal);
    this.resized = new ResizeObserver(() => this.arrange());
    this.resized.observe(this.el);
  }

  static async open(parent: HTMLElement, doc: PDFDocumentProxy, texts: Texts, place: ViewPlace, on: PagesEvents): Promise<Pages> {
    // Every page is taken to be as large as the one you see first, until its own size is known.
    const page = Math.min(place.page, doc.numPages);
    const pages = new Pages(parent, doc, texts, await sizeOf(doc, page), place, on);
    pages.arrange();
    void pages.readSizes().catch(() => {});
    return pages;
  }

  get count(): number {
    return this.doc.numPages;
  }

  /** The page that takes most of the tab, counted from 1. */
  get page(): number {
    return this.layout?.mainPage(this.el.scrollTop, this.el.clientHeight) ?? Math.min(this.place.page, this.count);
  }

  get zoom(): number | undefined {
    return this.layout?.zooms[this.page - 1];
  }

  box(index: number): PageBox | undefined {
    return this.boxes.get(index);
  }

  *drawnBoxes(): Iterable<PageBox> {
    for (const box of this.boxes.values()) if (box.textReady) yield box;
  }

  goTo(place: Place): void {
    this.place = { ...place, zoom: this.place.zoom };
    this.arrange();
  }

  /** Null fits the width. `at` is the point of the tab that stays still, its middle by default. */
  setZoom(zoom: number | null, at?: { x: number; y: number }): void {
    const old = this.layout;
    this.place.zoom = zoom === null ? null : clampZoom(zoom);
    if (!old) return this.on.onMove();
    const { x, y } = at ?? { x: this.el.clientWidth / 2, y: this.el.clientHeight / 2 };
    const held = old.placeAt(this.el.scrollTop + y);
    const was = old.boxes[held.page - 1]!;
    const across = (this.el.scrollLeft + x - was.left) / was.width;
    this.arrange(() => {
      const now = this.layout!.boxes[held.page - 1]!;
      this.el.scrollLeft = now.left + across * now.width - x;
      this.el.scrollTop = now.top + held.top * now.height - y;
      this.place = { ...this.layout!.placeAt(this.el.scrollTop), zoom: this.place.zoom };
    });
  }

  step(dir: 1 | -1): void {
    if (this.zoom) this.setZoom(stepZoom(this.zoom, dir));
  }

  /** Brings a range of a page's text on screen, in the middle unless it is well in view already. */
  reveal(range: Range): void {
    const view = this.el.getBoundingClientRect();
    const at = range.getBoundingClientRect();
    // The find bar may lie over the top.
    if (at.top < view.top + 4 * PAD || at.bottom > view.bottom - 2 * PAD) this.el.scrollTop += at.top - view.top - (view.height - at.height) / 2;
    if (at.left < view.left || at.right > view.right) this.el.scrollLeft += at.left - view.left - (view.width - at.width) / 2;
  }

  destroy(): void {
    this.stop.abort();
    this.resized.disconnect();
    window.clearTimeout(this.settling);
    cancelAnimationFrame(this.frame);
    for (const box of this.boxes.values()) box.destroy();
    this.boxes.clear();
    this.el.remove();
    this.firstDrawn();
  }

  private get gone(): boolean {
    return this.stop.signal.aborted;
  }

  private scrolled(): void {
    if (this.layout && Math.abs(this.el.scrollTop - this.set) > 1) {
      this.set = -1;
      this.place = { ...this.layout.placeAt(this.el.scrollTop), zoom: this.place.zoom };
    }
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.update();
    });
  }

  /** A pinch on a trackpad arrives as a wheel with Ctrl held. */
  private wheel(e: WheelEvent): void {
    if (!e.ctrlKey || !this.zoom) return;
    e.preventDefault();
    const box = this.el.getBoundingClientRect();
    // A mouse wheel moves in steps of 100 and more: no more than a quarter at once.
    const by = Math.max(-25, Math.min(25, e.deltaY));
    this.setZoom(this.zoom * Math.exp(-by / 100), { x: e.clientX - box.left, y: e.clientY - box.top });
  }

  /** Works out where every page lies, and stays at the same place unless `scroll` says where to go. */
  private arrange(scroll?: () => void): void {
    const { clientWidth } = this.el;
    // A tab at the back has no width: it is laid out when it is shown.
    if (this.gone || !clientWidth) return;
    const zoomed = this.layout && this.layout.zooms[0];
    this.layout = new Layout(this.sizes, this.place.zoom, clientWidth, PAD, GAP);
    this.sheet.style.width = `${this.layout.width}px`;
    this.sheet.style.height = `${this.layout.height}px`;
    if (scroll) scroll();
    else {
      this.el.scrollTop = this.layout.yOf(this.place);
      this.el.scrollLeft = this.layout.xOf(this.place, this.el.scrollLeft, clientWidth, PAD);
    }
    this.set = this.el.scrollTop;
    for (const box of this.boxes.values()) this.put(box);
    if (zoomed && zoomed !== this.layout.zooms[0]) {
      window.clearTimeout(this.settling);
      this.settling = window.setTimeout(() => {
        this.settling = 0;
        void this.draw();
      }, SETTLE);
    }
    this.update();
  }

  private put(box: PageBox): void {
    box.place(this.layout!.boxes[box.index]!, this.layout!.zooms[box.index]!);
  }

  /** The pages from `by` screens above to `by` screens below, first and last. */
  private near(by: number): [number, number] {
    const { scrollTop, clientHeight } = this.el;
    return [this.layout!.pageAt(scrollTop - by * clientHeight), this.layout!.pageAt(scrollTop + (1 + by) * clientHeight)];
  }

  private update(): void {
    if (!this.layout || this.gone) return;
    const [from, to] = this.near(1);
    const [keepFrom, keepTo] = this.near(2);
    for (const [index, box] of this.boxes) {
      if ((index >= keepFrom && index <= keepTo) || isSelected(box.el)) continue;
      box.destroy();
      this.boxes.delete(index);
    }
    for (let i = from; i <= to; i++) if (!this.boxes.has(i) && !this.coming.has(i)) void this.bring(i);
    void this.draw();
    this.on.onMove();
  }

  private async bring(index: number): Promise<void> {
    this.coming.add(index);
    try {
      const page = await this.doc.getPage(index + 1);
      const [from, to] = this.gone ? [0, -1] : this.near(1);
      if (index < from || index > to) return;
      const box = new PageBox(index, page, this.el.ownerDocument, { go: this.on.go, tooltip: this.on.tooltip, onText: this.on.onText });
      this.boxes.set(index, box);
      this.put(box);
      // In the order of the pages, so a selection runs through them.
      const next = [...this.boxes.values()].filter((b) => b.index > index).sort((a, b) => a.index - b.index)[0];
      this.sheet.insertBefore(box.el, next?.el ?? null);
      void this.draw();
    } catch (e) {
      if (!this.gone) console.debug('PDF viewer: page', index + 1, e);
    } finally {
      this.coming.delete(index);
    }
  }

  /** Draws one page at a time, those on screen first. */
  private async draw(): Promise<void> {
    if (this.drawing) return;
    this.drawing = true;
    try {
      for (let box = this.nextToDraw(); box; box = this.nextToDraw()) {
        const now = box;
        await now.draw(this.layout!.zooms[now.index]!);
        if (this.boxes.get(now.index) === now) void now.overlay().catch((e) => !this.gone && console.debug('PDF viewer: text', e));
      }
    } finally {
      this.drawing = false;
    }
  }

  private nextToDraw(): PageBox | undefined {
    if (this.gone || !this.layout || this.settling) return undefined;
    const [from, to] = this.near(0);
    const seen = (box: PageBox): boolean => box.index >= from && box.index <= to;
    const blurred = [...this.boxes.values()].filter((box) => !box.isSharp(this.layout!.zooms[box.index]!));
    const next = blurred.find(seen);
    if (!next && ![...this.coming].some((i) => i >= from && i <= to)) this.firstDrawn();
    return next ?? blurred[0];
  }

  private async readSizes(): Promise<void> {
    for (let from = 0; from < this.count && !this.gone; from += BATCH) {
      const numbers = Array.from({ length: Math.min(BATCH, this.count - from) }, (_, i) => from + i);
      const sizes = await Promise.all(numbers.map((i) => sizeOf(this.doc, i + 1).catch(() => this.sizes[i]!)));
      const changed = sizes.some((size, i) => size.width !== this.sizes[from + i]!.width || size.height !== this.sizes[from + i]!.height);
      this.sizes.splice(from, sizes.length, ...sizes);
      if (changed) this.arrange();
    }
  }
}

async function sizeOf(doc: PDFDocumentProxy, page: number): Promise<Size> {
  const { width, height } = (await doc.getPage(page)).getViewport({ scale: 1 });
  return { width, height };
}
