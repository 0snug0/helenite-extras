// For content a host modal cannot show, such as a table with its own buttons. Only an app frame has it:
// lift the frame over the window first, and put it back when the dialog goes.
ui.button(el, { text: 'Open frame dialog', onClick: async () => {
  const host = ui.getBridge().ui;
  await host.overlay?.(true);
  const close = () => {
    dialog.destroy();
    host.overlay?.(false);
  };
  // onClose: a click on the backdrop, or Escape inside the dialog
  const dialog = ui.frameDialog({ label: 'Releases for Kite Weather', onClose: close });
  const head = ui.sectionHeading(dialog.body, { title: 'Releases for Kite Weather' });
  ui.button(head.actions, { text: 'Close', onClick: close });
  ui.table(dialog.body, {
    columns: [{ key: 'name', title: 'Release', cell: (r) => r.name }, { key: 'size', title: 'Size', align: 'end', fit: true, cell: (r) => r.size }],
    rows: [{ name: 'Kite.Weather.2019.1080p', size: '8.1 GB' }, { name: 'Kite.Weather.2019.720p', size: '4.0 GB' }],
    actions: (r, box) => ui.button(box, { text: 'Get', onClick: () => ui.notice('Getting ' + r.name) }),
  });
} });
