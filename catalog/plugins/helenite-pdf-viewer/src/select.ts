// Selecting and copying the text over the pages.
import type { Texts } from './texts';

const TEXT = '.pdf-viewer-text';

/**
 * While you drag, a layer behind the words of a page takes the pointer, so the selection does not jump to the end when
 * the pointer is between two lines (as in pdf.js's own viewer).
 */
export function watchSelection(root: HTMLElement, texts: Texts, signal: AbortSignal): void {
  const doc = root.ownerDocument;
  let down = false;
  /** Cmd+A selects every page, also those that are not drawn. */
  let all = false;
  const mark = (): void => {
    const selection = doc.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    for (const layer of root.querySelectorAll(TEXT)) layer.classList.toggle('is-selecting', down && !!range?.intersectsNode(layer));
  };
  const up = (): void => {
    down = false;
    mark();
  };
  root.addEventListener('pointerdown', (e) => {
    all = false;
    const layer = (e.target as Element).closest(TEXT);
    if (!layer || e.button !== 0) return;
    down = true;
    layer.classList.add('is-selecting');
  }, { signal });
  doc.addEventListener('pointerup', up, { signal });
  doc.defaultView?.addEventListener('blur', up, { signal });
  doc.addEventListener('selectionchange', () => {
    if (down) mark();
    if (doc.getSelection()?.isCollapsed) all = false;
  }, { signal });
  root.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'a' || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
    e.preventDefault();
    doc.getSelection()?.selectAllChildren(root);
    all = true;
  }, { signal });
  root.addEventListener('copy', (e) => {
    e.preventDefault();
    if (all) {
      void texts.all().then((text) => doc.defaultView?.navigator.clipboard.writeText(text)).catch((err) => console.warn('PDF viewer: could not copy', err));
      return;
    }
    // Some PDFs hold letters no other app can take.
    e.clipboardData?.setData('text/plain', (doc.getSelection()?.toString() ?? '').replaceAll('\0', ''));
  }, { signal });
}

/** Whether the selection reaches into this page: it then stays, or a long selection would lose its start. */
export function isSelected(el: HTMLElement): boolean {
  const selection = el.ownerDocument.getSelection();
  return !!selection?.rangeCount && !selection.isCollapsed && selection.getRangeAt(0).intersectsNode(el);
}
