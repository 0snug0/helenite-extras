// A drawn table in the editor, and what a click on it does.
import { EditorView, WidgetType } from '@codemirror/view';
import { Component, MarkdownRenderer, type App } from 'obsidian';
import { drawable, EMPTY, placeOf } from './table';

/** These do something of their own when clicked. */
const ACTS = 'a, button, input, select, textarea, summary, label, audio, video, iframe';

const drawn = new WeakMap<HTMLElement, () => void>();

export class TableWidget extends WidgetType {
  constructor(private app: App, private text: string, private path: string) {
    super();
  }

  eq(other: TableWidget): boolean {
    return other.text === this.text && other.path === this.path;
  }

  toDOM(cm: EditorView): HTMLElement {
    const doc = cm.dom.ownerDocument;
    const el = doc.createElement('div');
    el.className = 'cm-embed-block cm-table-widget markdown-rendered';
    el.contentEditable = 'false';
    el.addEventListener('mousedown', (e) => this.press(cm, el, e));
    const component = new Component();
    component.load();
    // Pictures and other plugins can change its height at any time after it is drawn: the lines below move with it.
    const sizes = new doc.defaultView!.ResizeObserver(() => cm.requestMeasure());
    sizes.observe(el);
    drawn.set(el, () => {
      sizes.disconnect();
      component.unload();
    });
    MarkdownRenderer.render(this.app, drawable(this.text), el, this.path, component).then(
      () => cm.requestMeasure(),
      (e: unknown) => console.error('tables-while-editing: could not draw a table', e),
    );
    for (const cell of Array.from(el.querySelectorAll('th, td'))) if (cell.textContent === EMPTY) cell.textContent = '';
    return el;
  }

  destroy(el: HTMLElement): void {
    drawn.get(el)?.();
    drawn.delete(el);
  }

  /** The editor leaves everything in the table alone. */
  ignoreEvent(): boolean {
    return true;
  }

  private press(cm: EditorView, el: HTMLElement, e: MouseEvent): void {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    const acts = target.closest(ACTS);
    if (acts && el.contains(acts)) {
      // The click still opens the link, and the cursor stays where it is.
      if (acts.tagName === 'A') e.preventDefault();
      return;
    }
    const cell = cellAt(el, target, e.clientY);
    if (!cell) return;
    e.preventDefault();
    const head = cm.posAtDOM(el) + placeOf(this.text, cell.row, cell.col);
    const { anchor } = cm.state.selection.main;
    cm.dispatch({ selection: { anchor: e.shiftKey ? anchor : head, head }, scrollIntoView: true, userEvent: 'select.pointer' });
    cm.focus();
  }
}

/** The cell that was clicked. Beside a narrow table, the last cell of the row at that height. */
function cellAt(el: HTMLElement, target: HTMLElement, y: number): { row: number; col: number } | null {
  const rows = Array.from(el.querySelector('table')?.rows ?? []);
  for (const [row, { cells }] of rows.entries()) {
    const col = Array.from(cells).findIndex((cell) => cell.contains(target));
    if (col >= 0) return { row, col };
  }
  // With more to the side, it is the scroll bar that was pressed.
  if (el.scrollWidth > el.clientWidth) return null;
  const row = rows.findIndex((r) => y < r.getBoundingClientRect().bottom);
  return row < 0 ? null : { row, col: rows[row]!.cells.length - 1 };
}
