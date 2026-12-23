// Where a note's tab is scrolled to, and word of it each time that may have changed.
import type { MarkdownView } from 'obsidian';
import { current, match, type Entry } from './headings';

/** A heading this close under the top edge counts as at the top, in pixels. */
const SLACK = 8;

/** The reader moving the note by hand. */
const HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/** The entry whose section is at the top of the note, or -1. Null while the tab is not on screen. */
export function atTop(view: MarkdownView, list: readonly Entry[]): number | null {
  return view.getMode() === 'preview' ? reading(view, list) : editing(view, list);
}

function reading(view: MarkdownView, list: readonly Entry[]): number | null {
  const root = view.previewMode.containerEl;
  if (!root.clientHeight) return null;
  // The note's own blocks only: a heading of an embedded note or of a drawn block sits deeper.
  const drawn = Array.from(root.querySelectorAll<HTMLElement>(':scope > .markdown-preview-sizer > * > :is(h1, h2, h3, h4, h5, h6)'));
  const which = match(list, drawn.map((h) => ({ level: Number(h.tagName[1]), raw: h.dataset.heading ?? h.textContent ?? '' })));
  const starts = drawn.map((h, i) => ({ at: h.getBoundingClientRect().top, index: which[i]! })).filter((s) => s.index >= 0);
  return current(starts, root.getBoundingClientRect().top + SLACK);
}

function editing(view: MarkdownView, list: readonly Entry[]): number | null {
  const cm = (view.editor as unknown as { cm?: any }).cm;
  if (!cm?.scrollDOM.clientHeight) return null;
  const height = cm.scrollDOM.getBoundingClientRect().top - cm.documentTop + SLACK;
  const line = cm.state.doc.lineAt(cm.lineBlockAtHeight(height).from).number - 1;
  return current(list.map((e, index) => ({ at: e.line, index })), line);
}

/**
 * Calls `moved` when the note scrolls or changes height (pictures and drawings arrive late), and `taken` when the
 * reader moves it by hand. Returns what stops it.
 */
export function watch(view: MarkdownView, moved: () => void, taken: () => void): () => void {
  const el = view.contentEl;
  const win = el.ownerDocument.defaultView!;
  let frame = 0;
  const later = (): void => {
    frame ||= win.requestAnimationFrame(() => {
      frame = 0;
      moved();
    });
  };
  const resized = new win.ResizeObserver(later);
  const observe = (): void => {
    resized.disconnect();
    for (const node of el.querySelectorAll<HTMLElement>('.markdown-preview-sizer, .cm-content, .cm-scroller, .markdown-preview-view')) resized.observe(node);
  };
  // A note drawn again has a new column to watch.
  const redrawn = new win.MutationObserver((all) => {
    if (all.some((m) => Array.from(m.addedNodes).some((n) => (n as HTMLElement).classList?.contains('markdown-preview-sizer')))) observe();
    later();
  });
  redrawn.observe(el, { childList: true, subtree: true });
  observe();
  el.addEventListener('scroll', later, { capture: true, passive: true });
  for (const type of HANDS) el.addEventListener(type, taken, { capture: true, passive: true });
  return () => {
    win.cancelAnimationFrame(frame);
    resized.disconnect();
    redrawn.disconnect();
    el.removeEventListener('scroll', later, { capture: true });
    for (const type of HANDS) el.removeEventListener(type, taken, { capture: true });
  };
}
