// The find bar: a box, the count, previous, next and close. The same element is moved between editing and Reading view.
import { ui } from 'helenite';

export interface BarEvents {
  query(words: string): void;
  step(dir: 1 | -1): void;
  close(): void;
}

export class FindBar {
  /** Lies across the top of the note and holds the bar. */
  readonly frame: HTMLElement;
  readonly el: HTMLElement;
  readonly input: HTMLInputElement;
  private count: ReturnType<typeof ui.statusText>;

  constructor(doc: Document, private on: BarEvents) {
    this.frame = doc.createElement('div');
    this.frame.className = 'find-bar-frame';
    this.el = doc.createElement('div');
    this.el.className = 'find-bar';
    this.el.setAttribute('role', 'search');
    this.input = ui.textInput(this.el, { label: 'Find in note', placeholder: 'Find in note', onInput: (words) => on.query(words) });
    this.input.spellcheck = false;
    this.count = ui.statusText(this.el, '');
    this.count.classList.add('find-bar-count');
    this.count.setAttribute('aria-live', 'polite');
    ui.button(this.el, { variant: 'icon', icon: 'chevron-up', label: 'Previous match', onClick: () => on.step(-1) });
    ui.button(this.el, { variant: 'icon', icon: 'chevron-down', label: 'Next match', onClick: () => on.step(1) });
    ui.button(this.el, { variant: 'icon', icon: 'x', label: 'Close', onClick: () => on.close() });
    this.el.addEventListener('keydown', (e) => this.key(e));
  }

  private key(e: KeyboardEvent): void {
    if (e.isComposing) return;
    if (e.key === 'Escape') this.on.close();
    else if (e.key === 'Enter' && e.target === this.input) {
      this.on.step(e.shiftKey ? -1 : 1);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }

  setWords(words: string): void {
    this.input.value = words;
  }

  setCount(text: string): void {
    if (this.count.textContent !== text) this.count.textContent = text;
  }

  focus(): void {
    this.input.focus();
    this.input.select();
  }

  get focused(): boolean {
    return this.el.contains(this.el.ownerDocument.activeElement);
  }
}
