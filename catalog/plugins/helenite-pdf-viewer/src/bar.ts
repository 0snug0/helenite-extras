// The find bar: a box, the count, previous, next and close. It looks and works as the one of the Find in note plugin.
import { ui } from 'helenite';

export interface BarEvents {
  query(words: string): void;
  step(dir: 1 | -1): void;
  close(): void;
}

export class FindBar {
  readonly el: HTMLElement;
  private input: HTMLInputElement;
  private count: ReturnType<typeof ui.statusText>;

  constructor(parent: HTMLElement, on: BarEvents) {
    this.el = parent.createDiv({ cls: 'pdf-viewer-find', attr: { role: 'search' } });
    this.input = ui.textInput(this.el, { label: 'Find in this PDF', placeholder: 'Find in this PDF', onInput: (words) => on.query(words) });
    this.input.spellcheck = false;
    this.count = ui.statusText(this.el, '');
    this.count.classList.add('pdf-viewer-find-count');
    this.count.setAttribute('aria-live', 'polite');
    ui.button(this.el, { variant: 'icon', icon: 'chevron-up', label: 'Previous match', onClick: () => on.step(-1) });
    ui.button(this.el, { variant: 'icon', icon: 'chevron-down', label: 'Next match', onClick: () => on.step(1) });
    ui.button(this.el, { variant: 'icon', icon: 'x', label: 'Close', onClick: () => on.close() });
    this.el.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') on.close();
      else if (e.key === 'Enter' && e.target === this.input) on.step(e.shiftKey ? -1 : 1);
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
  }

  get words(): string {
    return this.input.value;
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
}
