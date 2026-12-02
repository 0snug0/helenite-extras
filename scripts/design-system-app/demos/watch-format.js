// The layout follows the width of the element, not the window: a list when narrow, a table from 480px. It calls back
// only when the format changes, so draw the first one yourself. Drag the corner to resize.
const box = el.createDiv({ attr: { style: 'resize: horizontal; overflow: auto; width: 100%; min-width: 220px' } });
const rows = [{ name: 'Fix the build', due: 'Today' }, { name: 'Plan the release', due: 'Friday' }];
const draw = (format) => {
  box.empty();
  ui.badge(box, format, 'accent');
  if (format === 'narrow') for (const r of rows) ui.listRow(box, { title: r.name, meta: r.due });
  else ui.table(box, { columns: [{ key: 'name', title: 'Task', cell: (r) => r.name }, { key: 'due', title: 'Due', fit: true, cell: (r) => r.due }], rows });
};
const layout = ui.watchFormat(box, draw); // or your own: { formats: { list: 0, board: 640 } }
draw(layout.format);
return () => layout.stop();
