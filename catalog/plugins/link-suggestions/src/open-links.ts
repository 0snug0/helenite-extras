// Opening a link to a note from the editor: a click in Live Preview, and a Cmd+click (Ctrl elsewhere) or the middle
// button in either editing mode. Web links are the editor's own, and are left to it.
import type { Extension } from '@codemirror/state';
import { EditorView, ViewPlugin } from '@codemirror/view';
import { editorInfoField, editorLivePreviewField, Keymap, parseLinktext, Platform, type App, type PaneType } from 'obsidian';
import { noteLinkAt } from './note-link';

/** How far the pointer moves with the button down before the press is a drag. */
const DRAG = 4;

interface Hit { link: string; source: string; from: number; to: number }
type Keys = Pick<MouseEvent, 'target' | 'type' | 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>;

/** The note link drawn under an event, in an editor that shows a file. */
function linkUnder(view: EditorView, target: EventTarget | null): Hit | null {
  const source = view.state.field(editorInfoField, false)?.file?.path;
  const el = (target as Element | null)?.closest?.('.cm-hmd-internal-link, .cm-link, .cm-url');
  if (source === undefined || !el || el.classList.contains('cm-hmd-embed') || !view.contentDOM.contains(el)) return null;
  const pos = view.posAtDOM(el);
  const line = view.state.doc.lineAt(pos);
  const found = noteLinkAt(line.text, pos - line.from);
  return found && { link: found.link, source, from: line.from + found.from, to: line.from + found.to };
}

/** Where a click there would open the link: `false` is this tab, `null` leaves the click to the editor. */
function destination(app: App, view: EditorView, e: Keys, hit: Hit): PaneType | false | null {
  if (e.button !== 0 && e.button !== 1) return null;
  const pane = Keymap.isModEvent(e as MouseEvent) as PaneType | false;
  if (pane) return pane;
  // Shift alone extends the selection, and Ctrl+click on a Mac asks for the menu.
  if (e.shiftKey || e.altKey || e.metaKey || (Platform.isMacOS && e.ctrlKey)) return null;
  if (!view.state.field(editorLivePreviewField, false)) return null;
  // With the cursor or the selection in it, the link shows its source and is being edited.
  if (view.state.selection.ranges.some((r) => r.from <= hit.to && r.to >= hit.from)) return null;
  const { path } = parseLinktext(hit.link);
  return !path || app.metadataCache.getFirstLinkpathDest(path, hit.source) ? false : null;
}

/** The press that may become a click on a link. */
interface Press { key: string; x: number; y: number; anchor: number | null; dragged: boolean }

const keyOf = (hit: Hit) => `${hit.from} ${hit.link}`;

export function openNoteLinks(app: App): Extension {
  const presses = new WeakMap<EditorView, Press>();

  /** Selects from where the press was, which the editor cannot do for a press it never saw. */
  function follow(view: EditorView, press: Press): void {
    const doc = view.dom.ownerDocument;
    const move = (e: MouseEvent) => {
      if (!(e.buttons & 1)) return stop();
      if (!press.dragged && Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG) return;
      press.dragged = true;
      if (press.anchor === null) return;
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

  /** Takes the press, so the cursor does not move into the link and show its source. */
  function down(e: MouseEvent, view: EditorView): boolean {
    presses.delete(view);
    const hit = linkUnder(view, e.target);
    if (!hit || destination(app, view, e, hit) === null) return false;
    const press = { key: keyOf(hit), x: e.clientX, y: e.clientY, anchor: view.posAtCoords({ x: e.clientX, y: e.clientY }), dragged: false };
    presses.set(view, press);
    if (e.button === 0) follow(view, press);
    return true;
  }

  /** `click` for the main button, `auxclick` for the middle one. */
  function up(e: MouseEvent, view: EditorView): boolean {
    const press = presses.get(view);
    presses.delete(view);
    if (!press) return false;
    if (press.dragged) return true;
    const hit = linkUnder(view, e.target);
    if (!hit || keyOf(hit) !== press.key) return false;
    const pane = destination(app, view, e, hit);
    if (pane === null) return false;
    const behind = pane === 'tab' && !e.shiftKey;
    void app.workspace.openLinkText(hit.link, hit.source, pane, behind ? { active: false } : undefined);
    return true;
  }

  return [EditorView.domEventHandlers({ mousedown: down, click: up, auxclick: up }), cursor(app)];
}

/**
 * The theme gives every link the hand pointer. Over a note link this says whether a click would open it, which
 * styles.css reads, and follows the keys held while the pointer rests there.
 */
function cursor(app: App): Extension {
  return ViewPlugin.define(
    (view) => {
      let over: EventTarget | null = null;
      const mark = (e: Omit<Keys, 'target' | 'type' | 'button'>) => {
        const hit = linkUnder(view, over);
        const data = view.scrollDOM.dataset;
        if (!hit) return void delete data.noteLink;
        const keys: Keys = { target: over, type: 'mousemove', button: 0, metaKey: e.metaKey, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey };
        data.noteLink = destination(app, view, keys, hit) === null ? 'text' : 'open';
      };
      const move = (e: MouseEvent) => {
        over = e.target;
        mark(e);
      };
      const key = (e: KeyboardEvent) => {
        if (over) mark(e);
      };
      const leave = () => {
        over = null;
        delete view.scrollDOM.dataset.noteLink;
      };
      const win = view.dom.ownerDocument.defaultView!;
      view.scrollDOM.addEventListener('mousemove', move);
      view.scrollDOM.addEventListener('mouseleave', leave);
      win.addEventListener('keydown', key, true);
      win.addEventListener('keyup', key, true);
      return {
        destroy() {
          leave();
          view.scrollDOM.removeEventListener('mousemove', move);
          view.scrollDOM.removeEventListener('mouseleave', leave);
          win.removeEventListener('keydown', key, true);
          win.removeEventListener('keyup', key, true);
        },
      };
    },
  );
}
