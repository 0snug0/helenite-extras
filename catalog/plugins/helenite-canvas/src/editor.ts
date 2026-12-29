// Writing in a text card: its markdown in a box over the card. Every key goes to the canvas at once, so a save or a
// change from elsewhere never waits for the box to close.
import { ui } from 'helenite';

export interface Editor {
  readonly id: string;
  /** The text when the box was opened, or as last taken in from elsewhere before anything was typed. */
  before: string;
  setText(value: string): void;
  close(): void;
}

export function openEditor(face: HTMLElement, id: string, before: string, on: { type(value: string): void; done(): void }): Editor {
  const box = ui.textInput(face, { multiline: true, value: before, label: 'Text of the card', placeholder: 'Write in markdown', onInput: on.type });
  box.addClass('hcanvas-editor');
  face.addClass('is-editing');
  let open = true;
  const close = (): void => {
    if (!open) return;
    open = false;
    face.removeClass('is-editing');
    box.remove();
    on.done();
  };
  box.addEventListener('blur', close);
  box.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key !== 'Escape' && !(e.key === 'Enter' && (e.metaKey || e.ctrlKey))) return;
    e.preventDefault();
    close();
  });
  box.focus({ preventScroll: true });
  box.setSelectionRange(before.length, before.length);
  return {
    id,
    before,
    setText(value) {
      const at = box.selectionStart;
      box.value = value;
      box.setSelectionRange(Math.min(at, value.length), Math.min(at, value.length));
    },
    close,
  };
}
