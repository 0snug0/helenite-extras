// The rows as a board: a lane for each value of one column. Dropping a card on a lane writes that value.
import { ui } from 'helenite';
import { groupsOf } from '../model';
import { isEmpty, text, type Column, type Row, type Value } from '../store/rows';
import { canEdit, nameOf, shownText, toneOf } from './cell';
import type { Host } from './host';

const NONE = 'none';
const laneId = (v: string | null) => (v === null ? NONE : `=${v}`);

export function drawBoard(parent: HTMLElement, column: Column, columns: Column[], rows: Row[], host: Host, more: boolean): void {
  const of = (r: Row) => (isEmpty(r.values[column.id]) ? null : text(r.values[column.id]));
  // A lane's own value, so a number or a yes/no is written back as one.
  const values = new Map<string, Value>([[NONE, null]]);
  for (const r of rows) values.set(laneId(of(r)), r.values[column.id] ?? null);
  const moves = !host.readOnly && column.editable && column.type !== 'list' && column.type !== 'object';
  const board = ui.board(parent, {
    label: `By ${column.name}`,
    ...(moves ? {
      onDragStart: () => host.hold(),
      onDragEnd: () => host.release(),
      onDrop: (id: string, lane: string) => {
        const row = rows.find((r) => r.id === id);
        if (row && laneId(of(row)) !== lane) host.edit(row, column, values.has(lane) ? values.get(lane)! : lane.slice(1));
      },
    } : {}),
  });
  const title = columns.find((c) => c.id === 'file.name') ?? columns.find((c) => c.id !== column.id) ?? column;
  const rest = columns.filter((c) => c !== title && c.id !== column.id && c.type !== 'formula' && c.type !== 'checkbox');
  const every = [...new Set([title, ...rest, column])];
  for (const g of groupsOf(host.view, column, [...new Set(rows.map(of))])) {
    const name = g ?? `No ${column.name.toLowerCase()}`;
    const lane = board.lane({ id: laneId(g), label: name });
    const mine = rows.filter((r) => of(r) === g);
    if (g === null) ui.statusText(lane.head, name);
    else ui.badge(lane.head, name, column.type === 'choice' ? toneOf(column, g) : 'default');
    // With rows still to read, a lane says so and does not look finished.
    ui.badge(lane.head, more ? `${mine.length}+` : String(mine.length)).addClass('hel-toolbar-end');
    if (!mine.length) ui.emptyState(lane.list, more ? 'None in the rows read so far' : 'No rows', { variant: 'inline' });
    for (const row of mine) {
      const label = nameOf(row, every);
      const card = lane.card({ id: row.id, title: label, label, onOpen: () => host.open(row), draggable: moves && canEdit(host, column, row) });
      const line = rest.map((c) => shownText(row.values[c.id])).filter(Boolean).slice(0, 3).join(' · ');
      if (line) card.meta.createSpan({ cls: 'bases-card-line', text: line, title: line });
      card.el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        ui.menu(host.rowMenu(row), e);
      });
      ui.moreButton(card.head, () => host.rowMenu(row), 'Row options').el.addClass('bases-card-more');
    }
  }
}
