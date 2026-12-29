// One page near the screen: its picture, the text you select over it, and its links.
import { TextLayer, type PDFPageProxy, type PageViewport, type RenderTask } from 'pdfjs-dist';
import { linkOf, type LinkTarget } from './links';
import { POINT } from './place';

/** A picture larger than this is drawn less sharp: 32 million dots take 128 MB. */
const MAX_DOTS = 32_000_000;

export interface PageEvents {
  /** A link to a place in this PDF. */
  go(target: LinkTarget): void;
  tooltip(el: HTMLElement, text: string): void;
  /** The text can be selected and searched now. */
  onText(): void;
}

export class PageBox {
  readonly el: HTMLElement;
  /** The element of each piece of text, in the order `PDFPageProxy.getTextContent` gives them. */
  pieces: HTMLElement[] = [];
  textReady = false;
  private canvas: HTMLCanvasElement | null = null;
  private drawnAt = 0;
  private task: RenderTask | null = null;
  private layer: TextLayer | null = null;
  private gone = false;

  constructor(readonly index: number, private page: PDFPageProxy, doc: Document, private on: PageEvents) {
    this.el = doc.createElement('div');
    this.el.className = 'pdf-viewer-page';
    this.el.setAttribute('role', 'region');
    this.el.setAttribute('aria-label', `Page ${index + 1}`);
  }

  /** Whether the picture still fits this zoom. */
  isSharp(zoom: number): boolean {
    return this.drawnAt === zoom;
  }

  place(box: { left: number; top: number; width: number; height: number }, zoom: number): void {
    const { style } = this.el;
    style.left = `${box.left}px`;
    style.top = `${box.top}px`;
    style.width = `${box.width}px`;
    style.height = `${box.height}px`;
    style.setProperty('--total-scale-factor', String(zoom * POINT));
  }

  /** Draws the picture; the old one stays until the new one is ready. */
  async draw(zoom: number): Promise<void> {
    this.task?.cancel();
    const doc = this.el.ownerDocument;
    const canvas = doc.createElement('canvas');
    const css = this.page.getViewport({ scale: zoom * POINT });
    const sharp = Math.min(doc.defaultView?.devicePixelRatio || 1, Math.sqrt(MAX_DOTS / (css.width * css.height)));
    const viewport = this.page.getViewport({ scale: zoom * POINT * sharp });
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    canvas.setAttribute('aria-hidden', 'true');
    const task = this.page.render({ canvas, viewport });
    this.task = task;
    try {
      await task.promise;
    } catch (e) {
      free(canvas);
      // Cancelled by a newer drawing or by scrolling away. Any other trouble leaves the page as far as it came.
      if (this.gone || this.task !== task) return;
      console.debug('PDF viewer: page', this.index + 1, e);
      this.drawnAt = zoom;
      return;
    } finally {
      if (this.task === task) this.task = null;
    }
    if (this.gone) return free(canvas);
    if (this.canvas) {
      this.canvas.replaceWith(canvas);
      free(this.canvas);
    } else this.el.prepend(canvas);
    this.canvas = canvas;
    this.drawnAt = zoom;
  }

  /** The text and the links. They follow the zoom by themselves. */
  async overlay(): Promise<void> {
    if (this.layer) return;
    const viewport = this.page.getViewport({ scale: POINT });
    const container = this.el.ownerDocument.createElement('div');
    container.className = 'pdf-viewer-text';
    this.layer = new TextLayer({ textContentSource: await this.page.getTextContent(), container, viewport });
    if (this.gone) return;
    await this.layer.render();
    if (this.gone) return;
    const end = this.el.ownerDocument.createElement('div');
    end.className = 'pdf-viewer-text-end';
    container.append(end);
    this.pieces = this.layer.textDivs;
    this.el.append(container);
    this.textReady = true;
    this.on.onText();
    await this.links(viewport);
  }

  private async links(viewport: PageViewport): Promise<void> {
    const found = await this.page.getAnnotations({ intent: 'display' });
    if (this.gone) return;
    for (const data of found) {
      const link = linkOf(data, this.index);
      if (!link) continue;
      const [left, bottom, right, top] = data.rect as [number, number, number, number];
      const [x1, y1] = viewport.convertToViewportPoint(left, top) as [number, number];
      const [x2, y2] = viewport.convertToViewportPoint(right, bottom) as [number, number];
      const a = this.el.ownerDocument.createElement('a');
      a.className = 'pdf-viewer-link';
      a.style.left = `${(100 * Math.min(x1, x2)) / viewport.width}%`;
      a.style.top = `${(100 * Math.min(y1, y2)) / viewport.height}%`;
      a.style.width = `${(100 * Math.abs(x2 - x1)) / viewport.width}%`;
      a.style.height = `${(100 * Math.abs(y2 - y1)) / viewport.height}%`;
      if ('url' in link) {
        // The app opens it where it opens every other web link.
        a.href = link.url;
        a.target = '_blank';
        a.rel = 'noopener nofollow';
        a.setAttribute('aria-label', link.url);
        this.on.tooltip(a, link.url);
      } else {
        a.href = '#';
        a.setAttribute('aria-label', 'Go to the place in this PDF');
        a.addEventListener('click', (e) => {
          e.preventDefault();
          this.on.go(link);
        });
      }
      this.el.append(a);
    }
  }

  /** Gives the picture's memory back. */
  destroy(): void {
    this.gone = true;
    this.task?.cancel();
    this.layer?.cancel();
    this.el.remove();
    if (this.canvas) free(this.canvas);
    this.canvas = null;
    this.pieces = [];
    this.page.cleanup();
  }
}

function free(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}
