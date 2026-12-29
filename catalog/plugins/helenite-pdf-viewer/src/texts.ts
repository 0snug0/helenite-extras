// The words of each page, read once and kept while the PDF is open.
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { fold, type Folded, type Match } from './match';

export interface PageText extends Folded {
  /** Where each piece of text starts in `raw`. The pieces are those of `PageBox.pieces`. */
  starts: number[];
}

export class Texts {
  private pages: (Promise<PageText> | undefined)[] = [];

  constructor(private doc: PDFDocumentProxy) {}

  get count(): number {
    return this.doc.numPages;
  }

  /** `index` counts from 0. A page that cannot be read has no words. */
  page(index: number): Promise<PageText> {
    return (this.pages[index] ??= this.read(index).catch(() => ({ ...fold(''), starts: [] })));
  }

  private async read(index: number): Promise<PageText> {
    const { items } = await (await this.doc.getPage(index + 1)).getTextContent();
    const starts: number[] = [];
    let raw = '';
    for (const item of items) {
      if (!('str' in item)) continue;
      starts.push(raw.length);
      raw += item.str;
      if (item.hasEOL) raw += '\n';
    }
    return { ...fold(raw), starts };
  }

  async all(): Promise<string> {
    const pages: string[] = [];
    for (let i = 0; i < this.count; i++) pages.push((await this.page(i)).raw.trim());
    return pages.join('\n\n');
  }
}

/** A match as a range over the elements of its page, or null when they are not there. */
export function rangeOf(text: PageText, pieces: HTMLElement[], match: Match): Range | null {
  const place = (at: number): [Node, number] | null => {
    let i = text.starts.findLastIndex((start) => start <= at);
    // Empty pieces have no letters and are not on the page.
    while (i > 0 && !pieces[i]?.firstChild) i--;
    const node = pieces[i]?.firstChild;
    return node ? [node, Math.min(at - text.starts[i]!, node.nodeValue?.length ?? 0)] : null;
  };
  const from = place(match.from);
  const to = place(match.to - 1);
  if (!from || !to) return null;
  const range = from[0].ownerDocument!.createRange();
  range.setStart(...from);
  range.setEnd(to[0], Math.min(to[1] + 1, to[0].nodeValue?.length ?? 0));
  return range;
}
