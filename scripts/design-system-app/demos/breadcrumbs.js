// One line: the last item is the current page, the earlier ones are buttons.
const trail = [
  { id: 'agents', text: 'Agents' },
  { id: 'sessions', text: 'Sessions' },
  { id: 'reusable', text: 'Reusable agents' },
];
const crumbs = ui.breadcrumbs(el, { items: trail, onSelect: (id) => crumbs.setItems(trail.slice(0, trail.findIndex((t) => t.id === id) + 1)) });
ui.button(el, { text: 'Whole trail', onClick: () => crumbs.setItems(trail) });
// In a short line the earlier steps shrink to an ellipsis first; every step keeps its whole text as its tooltip.
ui.breadcrumbs(el.createDiv({ attr: { style: 'width: 16rem' } }), {
  items: [
    { id: 'build', text: 'Build apps and plugins' },
    { id: 'reference', text: 'Reference for authors' },
    { id: 'parts', text: 'Design-system parts and their options' },
  ],
  onSelect: (id) => ui.notice(id),
});
// `keep` steps are never shortened: the names give way, the chapter numbers stay whole.
ui.breadcrumbs(el.createDiv({ attr: { style: 'width: 16rem' } }), {
  items: [
    { id: 'book', text: 'The bicycle blender' },
    { id: 'ch33', text: 'Ch 33', keep: true },
    { id: 'place', text: "Carl's Jug O' Boom" },
    { id: 'ch32', text: 'Ch 32', keep: true },
  ],
  onSelect: (id) => ui.notice(id),
});
// One step alone is the current page.
ui.breadcrumbs(el, { items: [{ id: 'home', text: 'Home' }] });
