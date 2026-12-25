// Reading view: the arrows, and the blocks a folded heading hides.
import { addArrow, arrowIn, turnArrow } from './arrow';
import { hidden, hiders, isEmpty, match, words, type Block } from './sections';
import type { Section } from './state';

const HIDDEN = 'fold-headings-hidden';
const FOLDED = 'fold-headings-folded';
/** A heading this close under the top edge counts as at the top, in pixels. */
const SLACK = 8;

export interface ReadingHost {
  sections(): readonly Section[];
  folded(): readonly Section[];
  toggle(section: Section): void;
  unfold(list: readonly Section[]): void;
}

interface Drawn {
  el: HTMLElement;
  heading: HTMLElement | null;
  block: Block;
  section: Section | null;
}

/** The note's own headings are right in its blocks: one of an embedded note or a drawn block sits deeper. */
const headingIn = (el: Element): HTMLElement | null => el.querySelector<HTMLElement>(':scope > :is(h1, h2, h3, h4, h5, h6)[data-heading]');

export class ReadingFolds {
  private redrawn: MutationObserver;
  private sizer: HTMLElement | null = null;

  /** `root` is the scroller the note is drawn in. It is filled again each time the note changes. */
  constructor(private root: HTMLElement, private host: ReadingHost) {
    this.redrawn = new MutationObserver(() => this.draw());
    this.redrawn.observe(root, { childList: true });
  }

  private blocks(): Drawn[] {
    const list = Array.from(this.sizer?.children ?? []).map((node): Drawn => {
      const el = node as HTMLElement;
      const heading = headingIn(el);
      const whole = el.matches('.mod-header, .mod-footer') || !!el.querySelector(':scope > .footnotes');
      return { el, heading, block: heading ? Number(heading.tagName[1]) : whole ? 0 : null, section: null };
    });
    const drawn = list.filter((d) => d.heading);
    const sections = this.host.sections();
    const which = match(sections, drawn.map((d) => ({ level: d.block!, text: words(d.heading!.dataset.heading!) })));
    drawn.forEach((d, i) => (d.section = sections[which[i]!] ?? null));
    return list;
  }

  private foldedIn(blocks: readonly Drawn[]): Set<number> {
    const folded = new Set(this.host.folded());
    return new Set(blocks.flatMap((d, i) => (d.section && folded.has(d.section) ? [i] : [])));
  }

  draw(): void {
    const sizer = this.root.querySelector<HTMLElement>(':scope > .markdown-preview-sizer');
    if (sizer !== this.sizer) {
      this.sizer = sizer;
      this.redrawn.disconnect();
      this.redrawn.observe(this.root, { childList: true });
      if (sizer) this.redrawn.observe(sizer, { childList: true });
    }
    const drawn = this.blocks();
    const blocks = drawn.map((d) => d.block);
    const folded = this.foldedIn(drawn);
    const hide = hidden(blocks, folded);
    drawn.forEach(({ el, heading, section }, i) => {
      if (el.classList.contains(HIDDEN) !== hide[i]) {
        el.classList.toggle(HIDDEN, hide[i]);
        // Out of reach of the keyboard and of screen readers, but still there for Find in note.
        el.inert = hide[i]!;
      }
      if (!heading) return;
      const arrow = arrowIn(heading);
      if (!section || isEmpty(blocks, i)) {
        arrow?.remove();
        heading.classList.remove(FOLDED);
        return;
      }
      heading.classList.toggle(FOLDED, folded.has(i));
      if (arrow) turnArrow(arrow, folded.has(i));
      else heading.prepend(addArrow(heading, folded.has(i), () => this.clicked(heading)));
    });
  }

  private clicked(heading: HTMLElement): void {
    const section = this.blocks().find((d) => d.heading === heading)?.section;
    if (section) this.host.toggle(section);
  }

  /** Unfolds what hides this part of the page. */
  reveal(node: Node | null): void {
    const drawn = this.blocks();
    const at = drawn.findIndex((d) => d.el.contains(node));
    if (at < 0 || !drawn[at]!.el.classList.contains(HIDDEN)) return;
    this.host.unfold(hiders(drawn.map((d) => d.block), this.foldedIn(drawn), at).map((i) => drawn[i]!.section!));
  }

  /** Runs `change`, and keeps the section you were reading at the top. */
  keepPlace(change: () => void): void {
    const top = this.root.getBoundingClientRect().top;
    const place = (el: HTMLElement): number => el.getBoundingClientRect().top;
    const drawn = this.blocks().filter((d) => d.heading);
    const shown = (d: Drawn): boolean => !d.el.classList.contains(HIDDEN);
    const at = drawn.findLastIndex((d) => shown(d) && place(d.heading!) <= top + SLACK);
    const was = at < 0 ? 0 : Math.max(place(drawn[at]!.heading!), top);
    change();
    const now = drawn.slice(0, at + 1).findLast(shown);
    if (now) this.root.scrollTop += place(now.heading!) - was;
  }

  /** Everything as it was before. */
  drop(): void {
    this.redrawn.disconnect();
    for (const { el, heading } of this.blocks()) {
      if (el.classList.contains(HIDDEN)) el.inert = false;
      el.classList.remove(HIDDEN);
      heading?.classList.remove(FOLDED);
      if (heading) arrowIn(heading)?.remove();
    }
  }
}
