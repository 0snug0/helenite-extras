// Buttons and form controls. `ui.settings.section` is a heading and its container, in a view as in a settings tab.
import type { App } from 'obsidian';
import { ui } from 'helenite';

/** Returns what frees the page's editor, for when the page is drawn over. */
export function drawInputs(el: HTMLElement, app: App): () => void {
  const buttons = ui.toolbar(ui.settings.section(el, 'Buttons'), { label: 'Button variants' });
  ui.button(buttons, { text: 'Default' });
  ui.button(buttons, { text: 'Primary', variant: 'primary' });
  ui.button(buttons, { text: 'Danger', variant: 'danger' });
  ui.button(buttons, { text: 'Link', variant: 'link' });
  ui.button(buttons, { variant: 'icon', icon: 'settings', label: 'Configure' });
  ui.button(buttons, { text: 'Pressed', pressed: true });
  ui.button(buttons, { text: 'Disabled', disabled: true });

  const fields = ui.settings.section(el, 'Fields');
  // A field names its control and shows its hint and error.
  const name = ui.field(fields, { label: 'Name', hint: 'Shown in the lists.', fill: true });
  ui.textInput(name.control, { value: 'Reading list', onInput: (v) => name.setError(v.trim() ? null : 'Enter a name.') });
  const key = ui.field(fields, { label: 'API key', fill: true });
  ui.textInput(key.control, { secret: true, placeholder: 'Paste the key' });
  const note = ui.field(fields, { label: 'Description', fill: true });
  ui.textInput(note.control, { multiline: true, rows: 3, placeholder: 'What the item is for' });
  ui.textInput(ui.field(fields, { label: 'Due', inline: true }).control, { type: 'date', value: '2026-03-05' });
  ui.textInput(ui.field(fields, { label: 'Billing month', inline: true }).control, { type: 'month', value: '2026-03' });
  const invalid = ui.field(fields, { label: 'Limit', inline: true });
  ui.textInput(invalid.control, { type: 'number', value: '0' });
  invalid.setError('Enter a number above 0.');
  const kind = ui.field(fields, { label: 'Kind', inline: true });
  // Picked with Cmd held, a kind is for this item only: the ring says so.
  const kinds = ui.dropdown(kind.control, {
    options: [{ value: 'note', text: 'Note' }, { value: 'link', text: 'Link' }], value: 'note', once: true,
    onChange: (_kind, forOnce) => ui.once.mark(kinds.el, 'Kind', forOnce === true),
  });

  const switches = ui.settings.section(el, 'Switches and sliders');
  const toggles = ui.toolbar(switches, { label: 'Switches' });
  ui.toggle(toggles, { value: true, label: 'Show finished items' });
  ui.toggle(toggles, { value: false, label: 'Sync items', disabled: true });
  ui.slider(ui.field(switches, { label: 'Items per page', inline: true }).control, { min: 10, max: 50, step: 5, value: 25, label: 'Items per page', onChange: () => {} });

  const lists = ui.settings.section(el, 'Lists to pick from');
  ui.checkList(ui.field(lists, { label: 'Show kinds', fill: true }).control, {
    options: [
      { value: 'note', text: 'Notes', detail: 'Markdown files in this project' },
      { value: 'link', text: 'Links' },
      { value: 'file', text: 'Files', detail: 'Not supported yet', disabled: true },
    ],
    value: ['note', 'link'],
  });
  ui.choiceList(ui.field(lists, { label: 'Open items in', fill: true }).control, {
    indicator: 'radio',
    options: [
      { value: 'tab', text: 'A new tab', detail: 'Keeps this view open', icon: 'plus-square', tag: 'Default', key: '1' },
      { value: 'split', text: 'A split', icon: 'columns-2', key: '2' },
      { value: 'window', text: 'A new window', icon: 'app-window', key: '3', disabled: true },
    ],
    value: 'tab',
    onChange: () => {},
  });

  const grids = ui.settings.section(el, 'Icon and colour grids');
  ui.pickerGrid(ui.field(grids, { label: 'Icon', fill: true }).control, {
    options: ['folder', 'star', 'book', 'music', 'code'].map((name) => ({ value: name, label: name, icon: name })),
    value: 'folder',
    onChange: () => {},
  });
  ui.pickerGrid(ui.field(grids, { label: 'Colour', fill: true }).control, {
    options: ['red', 'orange', 'green', 'blue', 'purple'].map((name) => ({ value: name, label: name, color: `var(--color-${name})` })),
    value: 'blue',
    onChange: () => {},
  });

  const compose = ui.settings.section(el, 'Composer');
  ui.composer(compose, {
    placeholder: 'Add a comment', hint: 'Enter sends, Shift+Enter starts a new line.',
    onAttach: () => [{ name: 'notes.md' }],
    onSubmit: (text) => void ui.notice(`Sent: ${text}`),
  });

  // Markdown that is not a file is written in the app's own editor, not in a text box.
  const markdown = ui.field(ui.settings.section(el, 'Markdown'), { label: 'Notes', hint: 'Markdown works.', fill: true });
  const notes = ui.markdownField(app, markdown.control, { value: 'Read the **first** chapter.\n\n- [ ] take notes', rows: 3 });
  return () => notes.destroy();
}
