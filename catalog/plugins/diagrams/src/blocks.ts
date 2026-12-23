// The blocks on screen: each is a diagram, "Empty diagram", or one line about a mistake with the source under it.
import { ui } from 'helenite';
import { drawDiagram, type Drawing } from './engine';
import { mistakeText } from './mistake';
import { readTheme } from './theme';

interface Block {
  source: string;
  /** Goes up with each draw, so a slow one never replaces a newer one. */
  turn: number;
}

export class Blocks {
  private readonly blocks = new WeakMap<HTMLElement, Block>();
  /** Weak: what shows a note drops its elements without telling, and this must not keep them. */
  private refs: WeakRef<HTMLElement>[] = [];

  draw(source: string, el: HTMLElement): Promise<void> | void {
    if (!this.blocks.has(el)) this.refs.push(new WeakRef(el));
    const block = { source, turn: (this.blocks.get(el)?.turn ?? 0) + 1 };
    this.blocks.set(el, block);
    if (!source.trim()) return this.show(el, source, { kind: 'empty' });
    const drawing = drawDiagram(source, readTheme(el.ownerDocument));
    if (!(drawing instanceof Promise)) return this.show(el, source, drawing);
    return drawing.then((done) => {
      if (this.blocks.get(el) === block) this.show(el, source, done);
    });
  }

  /** The theme changed: draws every block again in its colours. */
  redraw(): void {
    this.refs = this.refs.filter((ref) => ref.deref());
    for (const ref of this.refs) {
      const el = ref.deref();
      const block = el && this.blocks.get(el);
      if (el && block) void this.draw(block.source, el);
    }
  }

  private show(el: HTMLElement, source: string, drawing: Drawing): void {
    const doc = el.ownerDocument;
    const scrolled = el.querySelector('.diagrams-block')?.scrollLeft ?? 0;
    el.replaceChildren();
    if (drawing.kind === 'empty') {
      ui.emptyState(el, 'Empty diagram', { variant: 'inline' });
    } else if (drawing.kind === 'mistake') {
      ui.errorState(el, mistakeText(drawing), undefined, { variant: 'inline' });
      el.appendChild(doc.createElement('pre')).appendChild(doc.createElement('code')).textContent = source;
    } else {
      const box = el.appendChild(doc.createElement('div'));
      box.className = 'diagrams-block';
      box.appendChild(doc.importNode(drawing.svg, true));
      box.scrollLeft = scrolled;
    }
  }
}
