// What the cards of the settings screen share.
import { ui, type ButtonHandle, type CardHandle } from 'helenite';
import { setIcon } from 'obsidian';
import type { ScreenContext } from '../../screen';
import type { SettingsModel } from './model';

export interface CardContext extends ScreenContext {
  model: SettingsModel;
  /** Gone from the screen: an answer that comes now has nowhere to show. */
  stopped(): boolean;
}

/** Draws what changed. Called at each change, so it must keep what is being typed. */
export type Refresh = () => void;

/** A part of a card that is drawn again only when its `key` changes. The keyboard stays on the control with the same `data-key`. */
export function region(parent: HTMLElement, cls = ''): (key: unknown, draw: (el: HTMLElement) => void) => void {
  const el = parent.createDiv({ cls: `private-mail-region ${cls}`.trim() });
  let shown: string | null = null;
  return (key, draw) => {
    const next = JSON.stringify(key);
    if (next === shown) return;
    shown = next;
    const focused = el.contains(el.ownerDocument.activeElement) ? el.ownerDocument.activeElement?.closest<HTMLElement>('[data-key]')?.dataset.key : undefined;
    el.empty();
    draw(el);
    if (focused === undefined) return;
    const same = [...el.querySelectorAll<HTMLElement>('[data-key]')].find((x) => x.dataset.key === focused);
    (same && same.tabIndex >= 0 ? same : same?.querySelector<HTMLElement>('input, select, button'))?.focus({ preventScroll: true });
  };
}

/** A line with its controls at the end. Not `ui.listRow`: that shows its buttons only under the pointer, and takes no switch. */
export function item(parent: HTMLElement, o: { text: string; icon?: string; sub?: string }): HTMLElement {
  const row = parent.createDiv({ cls: 'private-mail-item' });
  if (o.icon) setIcon(row.createSpan({ cls: 'private-mail-item-icon', attr: { 'aria-hidden': 'true' } }), o.icon);
  const lines = row.createDiv({ cls: 'private-mail-item-lines' });
  lines.createDiv({ cls: 'private-mail-item-text', text: o.text });
  if (o.sub) lines.createDiv({ cls: 'private-mail-hint', text: o.sub });
  return row.createDiv({ cls: 'private-mail-item-end' });
}

export function iconButton(parent: HTMLElement, key: string, icon: string, label: string, onClick: () => unknown): ButtonHandle {
  const button = ui.button(parent, { icon, label, variant: 'icon', onClick });
  button.el.dataset.key = key;
  return button;
}

export const hint = (parent: HTMLElement, text: string): HTMLElement => parent.createDiv({ cls: 'private-mail-hint', text });

/** Says what was taken away, with a way back. */
export function undo(text: string, back: () => unknown): void {
  ui.notice(text, { action: { text: 'Undo', onClick: () => void back() } });
}

/** A plus at the top right of a card that opens a field under its head. `onAdd` answers a problem to show there, or null. */
export function addField(card: CardHandle, o: { label: string; field: string; placeholder?: string; prefill?: () => string; suffix?: () => string; onAdd: (text: string) => Promise<string | null> }): void {
  const plus = ui.button(card.head, { icon: 'plus', label: o.label, variant: 'icon', onClick: () => (row.hidden ? open() : close()) });
  plus.el.addClass('private-mail-add');
  const row = card.body.createDiv({ cls: 'private-mail-adding' });
  row.hidden = true;
  const field = ui.field(row, { label: o.field, fill: true });
  const input = ui.textInput(field.control, { placeholder: o.placeholder, onInput: () => field.setError(null), onEnter: () => void add() });
  const suffix = o.suffix && field.control.createSpan({ cls: 'private-mail-suffix' });
  const button = ui.button(field.control, { text: 'Add', variant: 'primary', onClick: () => void add() });
  let busy = false;
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    close();
  });
  function open(): void {
    row.hidden = false;
    plus.setPressed(true);
    if (suffix) suffix.setText(o.suffix!());
    if (!input.value) input.value = o.prefill?.() ?? '';
    input.focus();
  }
  function close(): void {
    row.hidden = true;
    input.value = '';
    field.setError(null);
    plus.setPressed(false);
    plus.el.focus();
  }
  async function add(): Promise<void> {
    if (busy) return;
    busy = true;
    button.setBusy(true);
    const wrong = await o.onAdd(input.value);
    busy = false;
    button.setBusy(false);
    if (!wrong) return close();
    field.setError(wrong);
    input.focus();
  }
}
