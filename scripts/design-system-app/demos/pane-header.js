let density = 'compact';
const pane = el.createDiv({ attr: { style: 'max-width: 320px' } });
const draw = () => {
  pane.empty();
  ui.paneHeader(pane, [ // placed first in the pane
    { icon: 'search', label: 'Search', id: 'search', onClick: () => ui.notice('Search') },
    { icon: 'plus', label: 'New chat', id: 'new', onClick: () => ui.notice('New chat') },
    // switches the list between one line and two per row; redraw on change so its icon follows
    ui.densityAction(density, (next) => { density = next; draw(); }),
  ]);
  const detailed = density === 'detailed';
  ui.listRow(pane, { title: 'Fix the build', meta: '2m', sub: detailed ? 'helenite · main' : undefined, onClick: () => {} });
  ui.listRow(pane, { title: 'Plan the release', meta: '1h', sub: detailed ? 'helenite · next' : undefined, onClick: () => {} });
};
draw();
