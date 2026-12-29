// The rows as a table: sort on a heading, change a cell in place, drag a heading's edge for its width.
import { ui } from 'helenite';
import { groupsOf } from '../model';
import { isEmpty, text, type Column, type Row } from '../store/rows';
import { drawCell } from './cell';
import type { Host } from './host';

const WIDE = 240;
const NORMAL = 140;
const LEAST = 60;

export function drawTable(parent: HTMLElement, columns: Column[], rows: Row[], host: Host): void {
  const widths = host.compact ? {} : host.view.widths;
  const width = (c: Column, i: number) => widths[c.id] ?? (i === 0 ? WIDE : NORMAL);
  const group = columns.length && host.view.group ? host.view.group.column : undefined;
  const t = ui.table<Row>(parent, {
    className: 'bases-table',
    fixed: true,
    columns: columns.map((c, i) => ({
      key: c.id,
      title: c.name,
      headTitle: c.name,
      width: host.compact ? (i === 0 ? '56%' : '44%') : `${width(c, i)}px`,
      align: c.type === 'number' ? 'end' : undefined,
      sortable: c.type !== 'formula',
      cell: (row, td) => drawCell(td, row, c, host),
    })),
    sort: host.sort && { key: host.sort.column, dir: host.sort.dir },
    onSort: (key) => host.sortBy(key),
    rowData: (row) => ({ row: row.id }),
    actions: (row, cell) => void ui.moreButton(cell, () => host.rowMenu(row), 'Row options'),
    ...(group ? { groups: groups(rows, group, host) } : { rows }),
  });
  if (!host.compact) {
    const sum = columns.reduce((n, c, i) => n + width(c, i), 0);
    // With widths the user set, the table is as wide as they are; else it fills the pane.
    if (Object.keys(widths).length) t.el.style.width = `calc(${sum}px + var(--bases-actions))`;
    else t.el.style.minWidth = `calc(${sum}px + var(--bases-actions))`;
  }
  t.el.querySelectorAll<HTMLElement>('tbody > tr[data-row]').forEach((tr) => {
    const row = rows.find((r) => r.id === tr.dataset.row)!;
    tr.addEventListener('contextmenu', (e) => {
      if ((e.target as Element).closest('input')) return;
      e.preventDefault();
      ui.menu(host.rowMenu(row), e);
    });
  });
  t.el.querySelectorAll<HTMLElement>('thead th').forEach((th, i) => {
    const c = columns[i];
    if (!c) return;
    th.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      ui.menu(host.headMenu(c), e);
    });
    if (!host.compact) resizer(th, t.el, i, (w) => host.resize(c.id, w));
  });
}

function groups(rows: Row[], id: string, host: Host): { title: string; rows: Row[] }[] {
  const of = (r: Row) => (isEmpty(r.values[id]) ? null : text(r.values[id]));
  const present = [...new Set(rows.map(of))];
  // The rows come in the order of their groups already, unless the file orders the groups itself.
  const order = host.view.groupOrder ? groupsOf(host.view, { id } as Column, present) : present;
  return order.map((g) => ({ title: g ?? 'No value', rows: rows.filter((r) => of(r) === g) })).filter((g) => g.rows.length);
}

/** The edge of a heading: drag it, or use the arrow keys, to change the column's width. */
function resizer(th: HTMLElement, table: HTMLTableElement, i: number, save: (width: number) => void): void {
  const edge = th.createDiv({ cls: 'bases-resize', attr: { role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Drag to resize', tabindex: '0' } });
  const cols = table.querySelectorAll<HTMLElement>('colgroup > col');
  const heads = table.querySelectorAll<HTMLElement>('thead th');
  const freeze = () => {
    const now = Array.from(heads, (h) => h.offsetWidth);
    now.forEach((w, n) => cols[n] && (cols[n]!.style.width = `${w}px`));
    table.style.minWidth = '0';
    table.style.width = `${now.reduce((a, b) => a + b, 0)}px`;
    return now;
  };
  const apply = (from: number[], width: number) => {
    cols[i]!.style.width = `${width}px`;
    table.style.width = `${from.reduce((a, b) => a + b, 0) - from[i]! + width}px`;
  };
  edge.addEventListener('click', (e) => e.stopPropagation());
  edge.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    save(Math.max(LEAST, th.offsetWidth + (e.key === 'ArrowLeft' ? -16 : 16)));
  });
  edge.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    edge.setPointerCapture(e.pointerId);
    const from = freeze();
    let width = from[i]!;
    const move = (m: PointerEvent) => apply(from, (width = Math.max(LEAST, Math.round(from[i]! + m.clientX - e.clientX))));
    edge.addEventListener('pointermove', move);
    edge.addEventListener('lostpointercapture', () => {
      edge.removeEventListener('pointermove', move);
      if (width !== from[i]) save(width);
    }, { once: true });
  });
}
