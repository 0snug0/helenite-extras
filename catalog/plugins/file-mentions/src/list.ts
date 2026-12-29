// A list at a message box: the box's own "/" list (`slashMenu` in packages/ui/src/composer.ts), with other things in it.
// The Earlier messages plugin draws its list with it too.

/** As the "/" list: its greatest height, the least it takes, and the gap to the box and to the window's edge. */
const HEIGHT = 240;
const LEAST = 80;
const GAP = 4;
const EDGE = 12;

let count = 0;

export interface ListOptions<T> {
  /** The class of the list, and the start of its ids. */
  cls: string;
  /** What it is a list of, for a screen reader. */
  label: string;
  row(entry: T): { name: string; desc: string; title: string };
  pick(entry: T): void;
  /** Shows a row's `title` on hover, in place of the system's own tooltip. */
  tooltip?(el: HTMLElement, text: string): void;
  /** The last row is the first one to pick: it is marked, the arrows stop at both ends, and the list goes over the whole box, buttons included, where it fits. */
  fromEnd?: boolean;
}

export class BoxList<T> {
  private readonly el: HTMLElement;
  private shown: T[] = [];
  private active = 0;
  /** What the "/" list had put on the input. */
  private controls: string | null = null;

  /** `input` keeps the focus: it says for a screen reader which row is marked. */
  constructor(composer: HTMLElement, private readonly input: HTMLElement, private readonly o: ListOptions<T>) {
    this.el = composer.ownerDocument.createElement('div');
    this.el.className = `hel-composer-menu ${o.cls}`;
    this.el.id = `${o.cls}-${++count}`;
    this.el.setAttribute('role', 'listbox');
    this.el.setAttribute('aria-label', o.label);
    this.el.hidden = true;
    composer.append(this.el);
  }

  get open(): boolean {
    return !this.el.hidden;
  }

  get current(): T | undefined {
    return this.shown[this.active];
  }

  show(rows: T[]): void {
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
    this.mark(this.o.fromEnd ? rows.length - 1 : 0);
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
    const last = this.shown.length - 1;
    const to = this.active + by;
    this.mark(this.o.fromEnd ? Math.min(last, Math.max(0, to)) : (to + last + 1) % (last + 1));
  }

  /** Over the box when there is more room there (or enough, with `fromEnd`), else under it. Fixed to the window, so a short pane does not cut it. */
  place(): void {
    if (!this.open) return;
    const card = this.o.fromEnd ? this.el.closest('.hel-composer.is-card') : null;
    const text = (card ?? this.input).getBoundingClientRect();
    // A long message is taller than the box it scrolls in.
    const box = (card ?? this.input.closest('.hel-composer-host'))?.getBoundingClientRect() ?? text;
    const top = Math.max(text.top, box.top);
    const bottom = Math.min(text.bottom, box.bottom);
    const height = this.input.ownerDocument.defaultView?.innerHeight ?? 0;
    const over = top >= height - bottom || (!!this.o.fromEnd && top - EDGE >= Math.min(HEIGHT, this.el.scrollHeight));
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

  private row(e: T, i: number): HTMLElement {
    const doc = this.el.ownerDocument;
    const { name: text, desc, title } = this.o.row(e);
    const row = doc.createElement('div');
    row.className = 'hel-composer-menu-item';
    row.id = `${this.el.id}-${i}`;
    row.setAttribute('role', 'option');
    if (this.o.tooltip) this.o.tooltip(row, title);
    else row.title = title;
    const name = doc.createElement('span');
    name.className = 'hel-composer-menu-name';
    name.textContent = text;
    row.append(name);
    if (desc) {
      const more = doc.createElement('span');
      more.className = 'hel-composer-menu-desc';
      more.textContent = desc;
      row.append(more);
    }
    // mousedown, not click: the focus, and the cursor, stay in the box.
    row.addEventListener('mousedown', (ev) => {
      ev.preventDefault();
      this.o.pick(e);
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
      // The first and the last go all the way, for the space around the rows.
      if (!k) this.el.scrollTop = 0;
      else if (k === this.shown.length - 1) this.el.scrollTop = this.el.scrollHeight;
      else if (row.offsetTop < this.el.scrollTop) this.el.scrollTop = row.offsetTop;
      else if (row.offsetTop + row.offsetHeight > this.el.scrollTop + this.el.clientHeight) this.el.scrollTop = row.offsetTop + row.offsetHeight - this.el.clientHeight;
    });
  }
}
