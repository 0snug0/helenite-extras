// A poster on its own, at 2:3, without a card around it. With no image it draws the title, so a missing cover still
// reads. An image URL must be in the app's `net` origins; this app has none, so both show their titles.
const row = el.createDiv({ attr: { style: 'display: flex; gap: var(--size-4-3); max-width: 280px' } });
ui.artwork(row.createDiv({ attr: { style: 'flex: 1' } }), { title: 'Heat' });
// onClick makes it a link with a tooltip; it never navigates by itself
ui.artwork(row.createDiv({ attr: { style: 'flex: 1' } }), { title: 'Arrival', tooltip: 'Open Arrival', onClick: () => ui.notice('Arrival') });
