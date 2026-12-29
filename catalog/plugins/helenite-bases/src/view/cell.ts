// One cell: how a value looks, and changing it in place.
import { setTooltip } from 'obsidian';
import { ui, type MenuItemSpec, type Tone } from 'helenite';
import { isEmpty, parseTyped, text, type Column, type Row, type Value } from '../store/rows';
import type { Host } from './host';

const TONES: Tone[] = ['default', 'accent', 'success', 'warning'];
export const toneOf = (column: Column, value: Value): Tone => TONES[Math.max(0, (column.options ?? []).indexOf(text(value))) % TONES.length]!;

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 20 });
export const shownText = (v: Value | undefined): string => (typeof v === 'number' ? number.format(v) : text(v));

/** A value that would not come back the same from one line of text: it is changed in the note. */
const wholeOnly = (column: Column, v: Value | undefined): boolean => column.type === 'object' || (Array.isArray(v) && v.some((x) => typeof x !== 'string' || x.includes(',')));

export function nameOf(row: Row, columns: Column[]): string {
  const own = row.values['file.name'];
  if (typeof own === 'string') return own.replace(/\.md$/, '');
  const first = columns.find((c) => !isEmpty(row.values[c.id]));
  return first ? text(row.values[first.id]).split('\n')[0]! : 'Empty row';
}

export function canEdit(host: Host, column: Column, row: Row): boolean {
  return !host.readOnly && column.editable && !wholeOnly(column, row.values[column.id]);
}

/** Fills a table cell. */
export function drawCell(td: HTMLTableCellElement, row: Row, column: Column, host: Host): void {
  const v = row.values[column.id];
  td.dataset.col = column.id;
  if (column.id === 'file.name') {
    const name = nameOf(row, []);
    const link = ui.button(td, { text: name, variant: 'link', onClick: (e) => host.open(row, e.metaKey || e.ctrlKey) });
    setTooltip(link.el, name);
    return;
  }
  if (column.type === 'formula') {
    td.addClass('is-default');
    td.setText('not supported');
    setTooltip(td, 'Formulas are kept in the file. Helenite does not work them out yet.');
    return;
  }
  const editable = canEdit(host, column, row);
  if (column.type === 'checkbox' && (typeof v === 'boolean' || isEmpty(v))) {
    ui.toggle(td, { value: v === true, label: `${column.name}: ${nameOf(row, host.view.order.map((id) => ({ id }) as Column))}`, hideLabel: true, disabled: !editable, onChange: (on) => host.edit(row, column, on) });
    return;
  }
  if (column.type === 'choice' && !isEmpty(v)) ui.badge(td, text(v), toneOf(column, v!));
  else td.setText(shownText(v));
  if (!isEmpty(v)) setTooltip(td, shownText(v));
  if (!editable) {
    if (!host.readOnly && column.editable) setTooltip(td, `${shownText(v)}\nChange this in the note.`);
    return;
  }
  td.addClass('bases-cell');
  td.tabIndex = 0;
  const start = () => {
    if (column.type === 'choice') choose(td, row, column, host);
    else typeInto(td, row, column, host);
  };
  td.addEventListener('click', () => {
    if (!td.hasClass('is-editing')) start();
  });
  td.addEventListener('keydown', (e) => {
    if (e.target !== td || (e.key !== 'Enter' && e.key !== 'F2' && e.key !== ' ')) return;
    e.preventDefault();
    start();
  });
}

/** The values of a choice, and typing another one. */
export function choiceItems(row: Row, column: Column, host: Host, other: () => void): MenuItemSpec[] {
  const now = text(row.values[column.id]);
  const items: MenuItemSpec[] = (column.options ?? []).map((o) => ({ title: o, checked: o === now, onClick: () => host.edit(row, column, o) }));
  if (now) items.push({ title: 'No value', icon: 'eraser', onClick: () => host.edit(row, column, null) });
  return [...items, ...(items.length ? ['separator' as const] : []), { title: 'Another value…', icon: 'pencil', onClick: other }];
}

function choose(td: HTMLTableCellElement, row: Row, column: Column, host: Host): void {
  const box = td.getBoundingClientRect();
  ui.menu(choiceItems(row, column, host, () => typeInto(td, row, column, host)), { x: box.left, y: box.bottom }, { doc: td.ownerDocument, width: box.width });
}

function typeInto(td: HTMLTableCellElement, row: Row, column: Column, host: Host): void {
  host.hold();
  const was = row.values[column.id];
  const before = [...td.childNodes];
  td.empty();
  td.addClass('is-editing');
  const dated = column.type === 'date' && (isEmpty(was) || /^\d{4}-\d{2}-\d{2}$/.test(text(was)));
  const input = ui.textInput(td, { value: text(was), type: dated ? 'date' : 'text', label: column.name });
  if (column.type === 'number') input.inputMode = 'decimal';
  let done = false;
  const finish = (save: boolean, next = 0) => {
    if (done) return;
    let value: Value = null;
    if (save && input.value !== text(was)) {
      try {
        value = parseTyped(input.value, column, was);
      } catch (e) {
        ui.notice((e as Error).message, { kind: 'error' });
        if (input.isConnected && next === 0) {
          input.focus();
          return;
        }
        save = false;
      }
    } else save = false;
    done = true;
    const table = td.closest('table');
    const at = { row: td.closest('tr')?.dataset.row, col: column.id };
    td.removeClass('is-editing');
    td.replaceChildren(...before);
    if (save) host.edit(row, column, value);
    host.release();
    // The table may have been drawn again: the same cell, or the next one that can be changed, takes the focus.
    const root = table?.isConnected ? table : td.ownerDocument.querySelector<HTMLElement>('.workspace-leaf.mod-active .bases-body table');
    const cells = Array.from(root?.querySelectorAll<HTMLElement>('td.bases-cell') ?? []);
    const i = cells.findIndex((c) => c.dataset.col === at.col && c.closest('tr')?.dataset.row === at.row);
    const to = cells[i + next];
    if (i < 0 || !to || lost) return;
    to.focus();
    if (next) to.click();
  };
  let lost = false;
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      finish(true, e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : 0);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      finish(false);
    }
  });
  input.addEventListener('blur', () => {
    // Taking the box out of the cell blurs it too.
    if (done) return;
    lost = true;
    // A value that does not fit is not kept when the cell is left.
    finish(true, 0);
    if (!done) finish(false);
  });
  input.focus();
  if (!dated) input.select();
}
