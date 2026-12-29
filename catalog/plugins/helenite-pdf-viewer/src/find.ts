// Finding words in a PDF: page by page from the one you are on, with the matches marked over the pages.
import type { FindBar } from './bar';
import { countText, findAll, type Match } from './match';
import type { Pages } from './pages';
import { rangeOf, type Texts } from './texts';

const ALL = 'pdf-viewer-find';
const NOW = 'pdf-viewer-find-now';
type Win = Window & typeof globalThis;

export class Finder {
  private words = '';
  private matches: Match[][] = [];
  /** The match you are on: a page (from 0) and its place among that page's matches. */
  private at: { page: number; match: number } | null = null;
  private busy = false;
  private noText = false;
  private runs = 0;
  private waiting = false;
  private mine: [string, Range][] = [];
  private win: Win;

  constructor(private pages: Pages, private texts: Texts, private bar: FindBar) {
    this.win = pages.el.ownerDocument.defaultView as Win;
  }

  /** `still` marks the matches without going to one, as when the file was written again. */
  async find(words: string, still = false): Promise<void> {
    const run = ++this.runs;
    this.words = words;
    this.matches = [];
    this.at = null;
    this.waiting = false;
    this.noText = true;
    this.busy = !!words.trim();
    this.report();
    void this.mark(run);
    if (!this.busy) return;
    const start = this.pages.page - 1;
    for (let k = 0; k < this.texts.count; k++) {
      const page = (start + k) % this.texts.count;
      const text = await this.texts.page(page);
      if (run !== this.runs) return;
      if (text.text.trim()) this.noText = false;
      const found = findAll(text, words);
      if (!found.length) continue;
      this.matches[page] = found;
      if (this.at) this.report();
      else {
        this.at = { page, match: 0 };
        this.report();
        if (!still) this.reveal();
      }
      if (this.pages.box(page)) void this.mark(run);
    }
    this.busy = false;
    this.report();
  }

  step(dir: 1 | -1): void {
    if (!this.at) return;
    const { page, match } = this.at;
    const here = this.matches[page]!;
    if (match + dir >= 0 && match + dir < here.length) this.at = { page, match: match + dir };
    else {
      const count = this.texts.count;
      let next = page;
      do next = (next + dir + count) % count;
      while (!this.matches[next]?.length);
      this.at = { page: next, match: dir === 1 ? 0 : this.matches[next]!.length - 1 };
    }
    this.report();
    this.reveal();
  }

  /** The text of a page came on screen. */
  textChanged(): void {
    if (this.waiting) this.reveal();
    else void this.mark(this.runs);
  }

  clear(): void {
    this.runs++;
    this.unmark();
  }

  private report(): void {
    let before = 0;
    let total = 0;
    this.matches.forEach((found, page) => {
      total += found.length;
      if (this.at && page < this.at.page) before += found.length;
    });
    this.bar.setCount(countText({ query: this.words, total, at: before + (this.at?.match ?? 0), busy: this.busy, noText: this.noText }));
  }

  /** Goes to the match: first to its page, when that is not drawn yet, then to the words. */
  private reveal(): void {
    const { at } = this;
    if (!at) return;
    const box = this.pages.box(at.page);
    this.waiting = !box?.textReady;
    if (this.waiting) {
      if (this.pages.page !== at.page + 1) this.pages.goTo({ page: at.page + 1, top: 0 });
      return;
    }
    const run = this.runs;
    void this.texts.page(at.page).then((text) => {
      if (run !== this.runs || this.at !== at) return;
      const range = rangeOf(text, box!.pieces, this.matches[at.page]![at.match]!);
      if (range) this.pages.reveal(range);
      void this.mark(run);
    });
  }

  private async mark(run: number): Promise<void> {
    const ranges: [string, Range][] = [];
    for (const box of [...this.pages.drawnBoxes()]) {
      const found = this.matches[box.index];
      if (!found) continue;
      const text = await this.texts.page(box.index);
      if (run !== this.runs) return;
      found.forEach((match, i) => {
        const range = rangeOf(text, box.pieces, match);
        if (range) ranges.push([this.at?.page === box.index && this.at.match === i ? NOW : ALL, range]);
      });
    }
    if (run !== this.runs) return;
    this.unmark();
    this.mine = ranges;
    for (const name of [ALL, NOW]) {
      const own = ranges.filter(([n]) => n === name);
      if (!own.length) continue;
      const highlight = this.win.CSS.highlights.get(name) ?? new this.win.Highlight();
      for (const [, range] of own) highlight.add(range);
      this.win.CSS.highlights.set(name, highlight);
    }
  }

  /** One highlight per window, shared by every PDF that is searched in it. */
  private unmark(): void {
    const { highlights } = this.win.CSS;
    for (const [name, range] of this.mine) highlights.get(name)?.delete(range);
    for (const name of [ALL, NOW]) if (highlights.get(name)?.size === 0) highlights.delete(name);
    this.mine = [];
  }
}
