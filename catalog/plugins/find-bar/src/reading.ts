// Finding in Reading view: over the text you see, found again when the note is drawn again.
import { PageMarks } from './marks';
import { findAll, matchFrom, step, type Match } from './match';
import { PageText } from './page-text';
import { EDGE, type Place, type Report } from './place';

/** A note is drawn in many small changes: wait for a pause. */
const SETTLE_MS = 80;
/** Sent from the text a match is in before going there: the Fold headings plugin unfolds the section around it. */
const REVEAL = 'helenite-reveal';

export class ReadingPlace implements Place {
  private page: PageText | null = null;
  private marks: PageMarks;
  private words = '';
  private from = 0;
  private matches: Match[] = [];
  private at = -1;
  private redrawn: MutationObserver;
  private resized: ResizeObserver;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private onScroll = (e: Event): void => {
    // A wide table that scrolls by itself moves the match under its ring.
    if (e.target !== this.root) this.circle();
  };

  /** `root` is the scroller the note is drawn in; the bar goes in the frame around it. */
  constructor(private root: HTMLElement, private report: Report) {
    this.marks = new PageMarks(root);
    const { ring } = this.marks;
    this.redrawn = new MutationObserver((all) => {
      const own = (nodes: NodeList): boolean => Array.from(nodes).every((n) => n === ring);
      if (all.every((m) => ring.contains(m.target) || (m.type === 'childList' && own(m.addedNodes) && own(m.removedNodes)))) return;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.again(), SETTLE_MS);
    });
    this.resized = new ResizeObserver(() => {
      // Nothing is visible in a tab at the back: look when it is shown.
      if (this.page) this.circle();
      else this.again();
    });
  }

  mount(frame: HTMLElement, bar: HTMLElement): void {
    frame.replaceChildren(bar);
    this.root.parentElement!.prepend(frame);
    this.redrawn.observe(this.root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'open', 'hidden'] });
    this.watchSize();
    this.root.addEventListener('scroll', this.onScroll, { capture: true, passive: true });
  }

  unmount(): void {
    clearTimeout(this.timer);
    this.redrawn.disconnect();
    this.resized.disconnect();
    this.root.removeEventListener('scroll', this.onScroll, { capture: true });
    this.marks.clear();
    this.page = null;
    this.matches = [];
    this.words = '';
  }

  selected(): string {
    return this.selection()?.toString() ?? '';
  }

  start(): void {
    const page = this.read();
    if (!page) return;
    const box = this.root.getBoundingClientRect();
    const selected = this.selection();
    const at = selected?.getBoundingClientRect();
    if (selected && at && at.top >= box.top && at.bottom <= box.bottom) this.from = page.placeOf(selected.startContainer, selected.startOffset);
    else this.from = page.placeBelow(box.top);
  }

  find(words: string, still = false): void {
    this.words = words;
    this.look(still);
  }

  step(dir: 1 | -1): void {
    const now = this.matches[this.at];
    if (!now) return;
    this.at = step(this.matches, now, dir);
    this.from = this.matches[this.at]!.from;
    this.reveal();
    this.report(this.matches.length, this.at);
  }

  focus(): void {
    // Only for now: a note that could always take the focus would get it on every click.
    this.root.tabIndex = -1;
    this.root.addEventListener('blur', () => this.root.removeAttribute('tabindex'), { once: true });
    this.root.focus({ preventScroll: true });
  }

  private selection(): Range | null {
    const selection = this.root.ownerDocument.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return null;
    const range = selection.getRangeAt(0);
    return this.root.contains(range.commonAncestorContainer) ? range : null;
  }

  private read(): PageText | null {
    if (!this.page && this.root.clientHeight) this.page = new PageText(this.root);
    return this.page;
  }

  /** The note was drawn again: the same words, near the same place, without scrolling. */
  private again(): void {
    this.page = null;
    this.watchSize();
    this.look(true);
  }

  private look(still: boolean): void {
    const page = this.read();
    this.matches = page ? findAll(page.text, this.words) : [];
    this.at = matchFrom(this.matches, this.from);
    this.marks.show(this.matches.map((m) => page!.mark(m)));
    if (still) this.circle();
    else this.reveal();
    this.report(this.matches.length, this.at);
  }

  private circle(): void {
    const now = this.matches[this.at];
    const range = now && this.page ? this.page.range(now) : null;
    // In a folded section there is nothing to put a ring around until you go to the match.
    this.marks.circle(range?.startContainer.parentElement?.closest('[inert]') ? null : range);
  }

  /** Brings the match on screen, in the middle unless it is well in view already. */
  private reveal(): void {
    const now = this.matches[this.at];
    if (!now || !this.page) return this.circle();
    const range = this.page.range(now);
    range.startContainer.parentElement!.dispatchEvent(new CustomEvent(REVEAL, { bubbles: true }));
    for (let el = range.startContainer.parentElement; el && this.root.contains(el); el = el.parentElement) {
      if (el.scrollWidth <= el.clientWidth || !/auto|scroll/.test(getComputedStyle(el).overflowX)) continue;
      const box = el.getBoundingClientRect();
      const at = range.getBoundingClientRect();
      if (at.left < box.left || at.right > box.right) el.scrollLeft += at.left - box.left - (box.width - at.width) / 2;
    }
    const box = this.root.getBoundingClientRect();
    const at = range.getBoundingClientRect();
    if (at.top < box.top + EDGE || at.bottom > box.bottom - EDGE) this.root.scrollTop += at.top - box.top - (box.height - at.height) / 2;
    this.circle();
  }

  private watchSize(): void {
    this.resized.disconnect();
    this.resized.observe(this.root);
    for (const child of Array.from(this.root.children)) if (child !== this.marks.ring) this.resized.observe(child);
  }
}
