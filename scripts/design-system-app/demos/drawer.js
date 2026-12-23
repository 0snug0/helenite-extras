// One thing from the page beside it, at full height; under 760px of pane it covers the page. It follows the pane live.
const people = [
  { name: 'Mara Voss', chapters: '1, 2, 4', known: ['Keeps the tide book for the north quay.', 'Has crossed the strait in fog eleven times.', 'Lost a boat, the Petrel, in the spring storm.', 'Knows which lamps on the point are dark, and why.'] },
  { name: 'Harbourmaster Ottoline Featherstonehaugh-Brandt of the Outer Moorings', chapters: '1, 3, 5', known: Array.from({ length: 40 }, (_, i) => 'Entry ' + (i + 1) + ' in the harbour log, in a neat hand.') },
  { name: 'The stranger', chapters: '5', known: [] },
];
let open = null;
let from = null;
let kept;
const close = () => {
  open?.destroy(); // Escape and the × only ask: the part never closes itself
  open = null;
  from?.focus();
};
const show = (p, link) => {
  from = link;
  // Opening another replaces the first (in a plugin, pass page: this.contentEl).
  // resizable: drag its left edge; keep what onResize gives and pass it back as width.
  open = ui.drawer({ label: p.name, onClose: close, resizable: true, width: kept, onResize: (w) => (kept = w) });
  open.head.createDiv({ text: p.name }); // the title comes first, on as many lines as it needs
  ui.button(open.head, { variant: 'icon', icon: 'arrow-up-right', label: 'Open the full page', onClick: () => ui.notice(p.name) });
  ui.button(open.head, { variant: 'icon', icon: 'x', label: 'Close', onClick: close });
  if (!p.known.length) return void ui.emptyState(open.body, 'Nothing is known about this yet');
  const known = ui.card(open.body, { title: 'Known so far', prose: true });
  for (const line of p.known) known.body.createEl('p', { text: line });
};
ui.table(el, {
  columns: [
    { key: 'name', title: 'Name', cell: (p, cell) => void ui.button(cell, { variant: 'link', text: p.name, onClick: (e) => show(p, e.currentTarget) }) },
    { key: 'chapters', title: 'Chapters', fit: true, cell: (p) => p.chapters },
  ],
  rows: people,
});
return () => open?.destroy();
