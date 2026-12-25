// The list of files: the message box's own "/" list (`slashMenu` in packages/ui/src/composer.ts), with files in it.
import type { Entry } from './rank';

/** As the "/" list: its greatest height, the least it takes, and the gap to the box and to the window's edge. */
const HEIGHT = 240;
const LEAST = 80;
const GAP = 4;
const EDGE = 12;

let count = 0;

export class FileList {
  private readonly el: HTMLElement;
  private shown: Entry[] = [];
  private active = 0;
  /** What the "/" list had put on the input. */
  private controls: string | null = null;

  /** `input` keeps the focus: it says for a screen reader which row is marked. */
  constructor(composer: HTMLElement, private readonly input: HTMLElement, private readonly pick: (e: Entry) => void) {
    this.el = composer.ownerDocument.createElement('div');
    this.el.className = 'hel-composer-menu file-mentions-list';
    this.el.id = `file-mentions-${++count}`;
    this.el.setAttribute('role', 'listbox');
    this.el.setAttribute('aria-label', 'Files');
    this.el.hidden = true;
    composer.append(this.el);
  }

  get open(): boolean {
    return !this.el.hidden;
  }

  get current(): Entry | undefined {
    return this.shown[this.active];
  }

  show(rows: Entry[]): void {
    if (!rows.length) return this.close();
    if (!this.open) {
      this.controls = this.input.getAttribute('aria-controls');
      this.input.setAttribute('aria-controls', this.el.id);
    }
    this.shown = rows;
    this.el.replaceChildren(...rows.map((e, i) => this.row(e, i)));
    this.el.hidden = false;
    this.el.scrollTop = 0;
    this.input.setAttribute('aria-expanded', 'true');
    this.place();
    this.mark(0);
  }

  close(): void {
    if (!this.open) return;
    this.el.hidden = true;
    this.el.replaceChildren();
    this.shown = [];
    if (this.controls) this.input.setAttribute('aria-controls', this.controls);
    else this.input.removeAttribute('aria-controls');
    this.input.setAttribute('aria-expanded', 'false');
    this.input.removeAttribute('aria-activedescendant');
  }

  move(by: number): void {
    this.mark((this.active + by + this.shown.length) % this.shown.length);
  }

  /** Over the box when there is more room there, else under it. Fixed to the window, so a short pane does not cut it. */
  place(): void {
    if (!this.open) return;
    const text = this.input.getBoundingClientRect();
    // A long message is taller than the box it scrolls in.
    const box = this.input.closest('.hel-composer-host')?.getBoundingClientRect() ?? text;
    const top = Math.max(text.top, box.top);
    const bottom = Math.min(text.bottom, box.bottom);
    const height = this.input.ownerDocument.defaultView?.innerHeight ?? 0;
    const over = top >= height - bottom;
    const room = Math.max(LEAST, (over ? top : height - bottom) - EDGE);
    Object.assign(this.el.style, {
      left: `${text.left}px`,
      width: `${text.width}px`,
      maxHeight: `${Math.min(HEIGHT, room)}px`,
      top: over ? '' : `${bottom + GAP}px`,
      bottom: over ? `${height - top + GAP}px` : '',
    });
  }

  destroy(): void {
    this.close();
    this.el.remove();
  }

  private row(e: Entry, i: number): HTMLElement {
    const doc = this.el.ownerDocument;
    const row = doc.createElement('div');
    row.className = 'hel-composer-menu-item';
    row.id = `${this.el.id}-${i}`;
    row.setAttribute('role', 'option');
    row.title = e.path;
    const name = doc.createElement('span');
    name.className = 'hel-composer-menu-name';
    name.textContent = e.name;
    row.append(name);
    if (e.folder) {
      const folder = doc.createElement('span');
      folder.className = 'hel-composer-menu-desc';
      folder.textContent = e.folder;
      row.append(folder);
    }
    // mousedown, not click: the focus, and the cursor, stay in the box.
    row.addEventListener('mousedown', (ev) => {
      ev.preventDefault();
      this.pick(e);
    });
    return row;
  }

  private mark(i: number): void {
    this.active = i;
    ([...this.el.children] as HTMLElement[]).forEach((row, k) => {
      row.classList.toggle('is-selected', k === i);
      row.setAttribute('aria-selected', String(k === i));
      if (k !== i) return;
      this.input.setAttribute('aria-activedescendant', row.id);
      // By hand: scrollIntoView could also scroll the pane the box is in.
      if (row.offsetTop < this.el.scrollTop) this.el.scrollTop = row.offsetTop;
      else if (row.offsetTop + row.offsetHeight > this.el.scrollTop + this.el.clientHeight) this.el.scrollTop = row.offsetTop + row.offsetHeight - this.el.clientHeight;
    });
  }
}
