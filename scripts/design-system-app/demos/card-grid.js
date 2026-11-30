const items = [
  { id: '1', title: 'Arrival', subtitle: '2016', meta: 'Watched', badges: ['4K'] },
  { id: '2', title: 'Dune', subtitle: '2021', badges: ['New'] },
  { id: '3', title: 'Heat', subtitle: '1995' },
];
el.append(ui.cardGrid({ items, minWidth: 110, onSelect: (i) => ui.notice(i.title), onRemove: (i) => ui.notice('Remove ' + i.title) }).el);
