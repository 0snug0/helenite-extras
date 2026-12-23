// The text of a drawn note as one string, and the way back from a place in it to the page.
import type { Match } from './match';

/** Text in these runs on from the text around it, so "**off**line" is one word. Anything else starts a new line. */
const INLINE = new Set(['A', 'ABBR', 'B', 'BDI', 'BDO', 'CITE', 'CODE', 'DEL', 'DFN', 'EM', 'FONT', 'I', 'INS', 'KBD', 'MARK', 'Q', 'S', 'SAMP', 'SMALL', 'SPAN', 'STRONG', 'SUB', 'SUP', 'U', 'VAR']);
const SKIP = 'script, style, button, textarea, select, .find-bar-ring';

interface Piece {
  node: Text;
  from: number;
}

export class PageText {
  readonly text: string;
  private pieces: Piece[] = [];

  constructor(private root: HTMLElement) {
    const seen = new Map<Element, { block: Element; shown: boolean }>();
    const about = (el: Element) => {
      let known = seen.get(el);
      if (!known) {
        let block = el;
        while (block !== root && INLINE.has(block.tagName) && block.parentElement) block = block.parentElement;
        known = { block, shown: !el.closest(SKIP) && el.checkVisibility({ visibilityProperty: true }) };
        seen.set(el, known);
      }
      return known;
    };
    const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    const parts: string[] = [];
    let length = 0;
    let block: Element | null = null;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeType !== Node.TEXT_NODE) {
        // A line break, a picture or a new block in between ends the run.
        if (!INLINE.has((node as Element).tagName)) block = null;
        continue;
      }
      const { block: its, shown } = about(node.parentElement!);
      if (!shown || !(node as Text).data) continue;
      if (its !== block && length) {
        parts.push('\n');
        length++;
      }
      block = its;
      this.pieces.push({ node: node as Text, from: length });
      // One for one, so places stay right: a line break in the markdown is drawn as a space.
      const pre = its.closest('pre');
      const data = (node as Text).data;
      parts.push(pre ? data : data.replace(/\s/g, ' '));
      length += data.length;
    }
    this.text = parts.join('');
  }

  private pieceAt(place: number): number {
    let lo = 0;
    let hi = this.pieces.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.pieces[mid]!.from <= place) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  private ends(m: Match): StaticRangeInit {
    const a = this.pieces[this.pieceAt(m.from)]!;
    const b = this.pieces[this.pieceAt(m.to - 1)]!;
    return { startContainer: a.node, startOffset: m.from - a.from, endContainer: b.node, endOffset: m.to - b.from };
  }

  /** A range that costs little: a common letter has thousands of matches. */
  mark(m: Match): StaticRange {
    return new StaticRange(this.ends(m));
  }

  range(m: Match): Range {
    const at = this.ends(m);
    const range = this.root.ownerDocument.createRange();
    range.setStart(at.startContainer, at.startOffset);
    range.setEnd(at.endContainer, at.endOffset);
    return range;
  }

  /** The place in the text of a point of the page, such as the start of the selection. */
  placeOf(node: Node, offset: number): number {
    const piece = this.pieces.find((p) => p.node === node);
    if (piece) return piece.from + offset;
    const next = this.pieces.find((p) => node.compareDocumentPosition(p.node) & Node.DOCUMENT_POSITION_FOLLOWING);
    return next ? next.from : 0;
  }

  /** The place of the first text at or below a height on the screen. */
  placeBelow(top: number): number {
    const range = this.root.ownerDocument.createRange();
    const above = (i: number): boolean => {
      // Space between blocks takes no room on the page: ask the text after it.
      for (; i < this.pieces.length; i++) {
        range.selectNodeContents(this.pieces[i]!.node);
        const box = range.getBoundingClientRect();
        if (box.height) return box.bottom <= top;
      }
      return false;
    };
    let lo = 0;
    let hi = this.pieces.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (above(mid)) lo = mid + 1;
      else hi = mid;
    }
    return this.pieces[lo]?.from ?? 0;
  }
}
