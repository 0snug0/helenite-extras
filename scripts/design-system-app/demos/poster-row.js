const items = ['Arrival', 'Dune', 'Heat', 'Ran', 'Alien', 'Up'].map((title) => ({ id: title, title, subtitle: 'Film' }));
el.append(ui.posterRow({ title: 'Up next', items, onSelect: (i) => ui.notice(i.title) }).el);
