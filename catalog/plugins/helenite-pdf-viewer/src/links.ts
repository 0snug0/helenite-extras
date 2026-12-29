// The links of a PDF: to the web, or to a place in the same file. Anything else (scripts, programs, other files) is left out.
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { Place } from './place';

/** A named place, or a page and a position on it, as the PDF writes them. */
export type LinkTarget = { dest: string | unknown[] } | { page: number } | { last: true };

interface Annotation {
  subtype?: string;
  url?: string;
  dest?: string | unknown[] | null;
  action?: string;
}

export function linkOf(a: Annotation, index: number): LinkTarget | { url: string } | null {
  if (a.subtype !== 'Link') return null;
  if (a.url) return /^(https?|mailto):/i.test(a.url) ? { url: a.url } : null;
  if (a.dest) return { dest: a.dest };
  if (a.action === 'NextPage') return { page: index + 2 };
  if (a.action === 'PrevPage') return { page: Math.max(1, index) };
  if (a.action === 'FirstPage') return { page: 1 };
  if (a.action === 'LastPage') return { last: true };
  return null;
}

/** Which of a destination's numbers is the height on the page: `/XYZ left top zoom`, `/FitH top`, `/FitR left bottom right top`. */
const TOP: Record<string, number> = { XYZ: 3, FitH: 2, FitBH: 2, FitR: 5 };

/** Where a link leads, or null when the PDF names a place it does not have. */
export async function resolveLink(doc: PDFDocumentProxy, target: LinkTarget): Promise<Place | null> {
  if ('last' in target) return { page: doc.numPages, top: 0 };
  if ('page' in target) return { page: Math.min(target.page, doc.numPages), top: 0 };
  const dest = typeof target.dest === 'string' ? await doc.getDestination(target.dest) : target.dest;
  if (!Array.isArray(dest)) return null;
  const ref = dest[0] as unknown;
  const index = typeof ref === 'number' ? ref : ref ? await doc.getPageIndex(ref as Parameters<PDFDocumentProxy['getPageIndex']>[0]) : -1;
  if (index < 0 || index >= doc.numPages) return null;
  const y = dest[TOP[(dest[1] as { name?: string } | undefined)?.name ?? ''] ?? -1] as unknown;
  if (typeof y !== 'number') return { page: index + 1, top: 0 };
  const viewport = (await doc.getPage(index + 1)).getViewport({ scale: 1 });
  const [, top] = viewport.convertToViewportPoint(0, y) as [number, number];
  return { page: index + 1, top: Math.min(1, Math.max(0, top / viewport.height)) };
}
