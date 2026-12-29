// New saved message and Edit saved message: a name and a text.
import type { App } from 'obsidian';
import { ui } from 'helenite';
import type { Draft } from './messages';

export function askMessage(app: App, o: { title: string; name?: string; text?: string }): Promise<Draft | null> {
  let name = o.name ?? '';
  let text = o.text ?? '';
  return ui.dialog<Draft>(app, {
    title: o.title,
    render: (body, ctx) => {
      const whole = (): boolean => !!name.trim() && !!text.trim();
      const check = (): void => void ctx.button('save')?.setDisabled(!whole());
      const form = body.createDiv({ cls: 'saved-messages-dialog' });
      const named = ui.field(form, { label: 'Name', fill: true });
      ui.textInput(named.control, {
        value: name, label: 'Name', placeholder: 'Merge',
        onInput: (v) => { name = v; check(); },
        onEnter: () => ctx.button('save')?.el.click(),
      });
      const message = ui.field(form, { label: 'Message', fill: true });
      ui.textInput(message.control, { multiline: true, rows: 6, value: text, label: 'Message', onInput: (v) => { text = v; check(); } });
      // The buttons are drawn after the body.
      queueMicrotask(check);
    },
    actions: [{ id: 'save', text: 'Save', variant: 'primary', onClick: (ctx) => { if (name.trim() && text.trim()) ctx.close({ name, text }); } }],
  });
}
