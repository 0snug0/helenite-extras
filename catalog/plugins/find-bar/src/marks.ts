// Marks on a drawn note. The matches use the browser's own highlights, which leave the page's elements alone.
// A highlight cannot have an outline, so the ring around the match you are on is drawn over the page.

const NAME = 'find-bar';
type Win = Window & typeof globalThis;

export class PageMarks {
  readonly ring: HTMLElement;
  private mine: StaticRange[] = [];
  private win: Win | null = null;

  constructor(private root: HTMLElement) {
    this.ring = root.ownerDocument.createElement('div');
    this.ring.className = 'find-bar-ring';
    this.ring.setAttribute('aria-hidden', 'true');
  }

  /** One highlight per window, shared by every note that is searched in it. */
  show(ranges: StaticRange[]): void {
    this.clearRanges();
    if (!ranges.length) return;
    this.win = this.root.ownerDocument.defaultView as Win;
    const { highlights } = this.win.CSS;
    const highlight = highlights.get(NAME) ?? new this.win.Highlight();
    // Off the page while it fills: on it, every range added is worked out by itself.
    highlights.delete(NAME);
    for (const range of ranges) highlight.add(range);
    highlights.set(NAME, highlight);
    this.mine = ranges;
  }

  private clearRanges(): void {
    const highlights = this.win?.CSS.highlights;
    const highlight = highlights?.get(NAME);
    if (!highlight || !this.mine.length) return;
    highlights!.delete(NAME);
    for (const range of this.mine) highlight.delete(range);
    if (highlight.size) highlights!.set(NAME, highlight);
    this.mine = [];
  }

  /** One box per line the match is on. */
  circle(range: Range | null): void {
    // Everything is measured before anything is changed: a long note takes a while to lay out.
    const { left, top } = this.root.getBoundingClientRect();
    const [x, y] = [left - this.root.scrollLeft, top - this.root.scrollTop];
    const lines = range ? linesOf(range) : [];
    this.ring.replaceChildren();
    if (!range) return void this.ring.remove();
    if (this.ring.parentElement !== this.root) this.root.appendChild(this.ring);
    for (const line of lines) {
      const box = this.ring.ownerDocument.createElement('div');
      box.style.left = `${line.left - x}px`;
      box.style.top = `${line.top - y}px`;
      box.style.width = `${line.right - line.left}px`;
      box.style.height = `${line.bottom - line.top}px`;
      this.ring.appendChild(box);
    }
  }

  clear(): void {
    this.clearRanges();
    this.circle(null);
  }
}

/** A match over bold and plain text is several boxes side by side: one per line. */
function linesOf(range: Range): { left: number; right: number; top: number; bottom: number }[] {
  const lines: { left: number; right: number; top: number; bottom: number }[] = [];
  for (const { left, right, top, bottom, width } of Array.from(range.getClientRects())) {
    if (!width) continue;
    const last = lines.at(-1);
    if (last && top < last.bottom && bottom > last.top && left >= last.left) {
      last.right = Math.max(last.right, right);
      last.top = Math.min(last.top, top);
      last.bottom = Math.max(last.bottom, bottom);
    } else lines.push({ left, right, top, bottom });
  }
  return lines;
}
