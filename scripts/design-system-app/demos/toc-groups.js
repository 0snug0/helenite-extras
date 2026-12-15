// A sidebar of pages: `group: true` makes a row that folds the deeper entries after it. It does not call onSelect.
const items = [
  { id: 'sessions', text: 'Sessions', group: true },
  { id: 'chat', text: 'Chat', level: 2 },
  { id: 'harness', text: 'Harness', level: 2 },
  { id: 'reusable', text: 'Reusable agents and the settings each one keeps between runs', level: 2 },
  { id: 'note', text: 'In the note', group: true },
  { id: 'session-notes', text: 'Session notes', level: 2 },
  { id: 'questions', text: 'Questions', level: 2 },
  { id: 'beyond', text: 'Beyond the desk', group: true },
  { id: 'voice', text: 'Voice', level: 2 },
  { id: 'remote', text: 'Remote sessions', level: 2 },
];
// Keep the folded groups yourself: collapsedGroups starts them, onGroupToggle reports each change.
const folded = new Set(['beyond']);
const state = ui.statusText(el, 'Folded: beyond');
// The group holding the active entry is always open.
const pages = ui.toc(el.createDiv({ attr: { style: 'width: 14rem' } }), {
  title: 'Agents',
  items,
  active: 'reusable',
  collapsedGroups: [...folded],
  onSelect: (id) => pages.setActive(id),
  onGroupToggle: (id, collapsed) => {
    if (collapsed) folded.add(id); else folded.delete(id);
    state.textContent = 'Folded: ' + ([...folded].join(', ') || 'none');
  },
});
