// A click on a tag: in Reading view, in Live Preview, and with Cmd (Ctrl elsewhere) in Source mode.
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { editorLivePreviewField, Keymap, Platform } from 'obsidian';
import { tagAt } from './line';

/** How far the pointer moves with the button down before the press is a drag. */
const DRAG = 4;

type Show = (tag: string) => void;

/** For a document with rendered notes. A drag or Shift+click selects text and is left alone. */
export function renderedClick(show: Show): (e: MouseEvent) => void {
  return (e) => {
    const link = (e.target as Element | null)?.closest?.('a.tag');
    if (!link || e.button !== 0 || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const selection = link.ownerDocument.getSelection();
    if (selection && !selection.isCollapsed && selection.containsNode(link, true)) return;
    const tag = link.textContent?.trim();
    if (tag) show(tag);
  };
}

export function editorClicks(show: Show): Extension {
  interface Press { tag: string; x: number; y: number; anchor: number; dragged: boolean }
  const presses = new WeakMap<EditorView, Press>();

  function tagUnder(view: EditorView, e: MouseEvent): { tag: string; from: number; to: number } | null {
    const el = (e.target as Element | null)?.closest?.('.cm-hashtag');
    if (!el || !view.contentDOM.contains(el)) return null;
    const pos = view.posAtDOM(el);
    const line = view.state.doc.lineAt(pos);
    const found = tagAt(line.text, pos - line.from);
    return found && { tag: found.tag, from: line.from + found.from, to: line.from + found.to };
  }

  /** Whether a click there opens the pane, rather than moving the cursor. */
  function opens(view: EditorView, e: MouseEvent, hit: { from: number; to: number }): boolean {
    if (e.button !== 0) return false;
    if (Keymap.isModEvent(e)) return true;
    // Shift alone extends the selection, and Ctrl+click on a Mac asks for the menu.
    if (e.shiftKey || e.altKey || e.metaKey || (Platform.isMacOS && e.ctrlKey)) return false;
    if (!view.state.field(editorLivePreviewField, false)) return false;
    // With the cursor in it, the tag is being edited.
    return !view.state.selection.ranges.some((r) => r.from <= hit.to && r.to >= hit.from);
  }

  /** Selects from where the press was, which the editor cannot do for a press it never saw. */
  function follow(view: EditorView, press: Press): void {
    const doc = view.dom.ownerDocument;
    const move = (e: MouseEvent) => {
      if (!(e.buttons & 1)) return stop();
      if (!press.dragged && Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG) return;
      press.dragged = true;
      view.dispatch({ selection: { anchor: press.anchor, head: view.posAtCoords({ x: e.clientX, y: e.clientY }, false) }, scrollIntoView: true, userEvent: 'select.pointer' });
      view.focus();
    };
    const stop = () => {
      doc.removeEventListener('mousemove', move);
      doc.removeEventListener('mouseup', stop);
    };
    doc.addEventListener('mousemove', move);
    doc.addEventListener('mouseup', stop);
  }

  return EditorView.domEventHandlers({
    mousedown(e, view) {
      presses.delete(view);
      const hit = tagUnder(view, e);
      if (!hit || !opens(view, e, hit)) return false;
      const press = { tag: hit.tag, x: e.clientX, y: e.clientY, anchor: view.posAtCoords({ x: e.clientX, y: e.clientY }, false), dragged: false };
      presses.set(view, press);
      follow(view, press);
      return true;
    },
    click(e, view) {
      const press = presses.get(view);
      presses.delete(view);
      if (!press) return false;
      if (!press.dragged && tagUnder(view, e)?.tag === press.tag) show(press.tag);
      return true;
    },
  });
}
