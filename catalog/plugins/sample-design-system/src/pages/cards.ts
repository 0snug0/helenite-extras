// Parts that group content: cards, disclosure cards, key-value lists, code blocks, changed lines, comment threads, and the parts for
// collections with artwork and figures (media cards, ratings, stat tiles, headings, a month grid), and the parts that
// change the layout as the panel is resized.
import { ui, type DrawerHandle } from 'helenite';

/** Returns what frees the page: the layouts watching its width. */
export function drawCards(el: HTMLElement): () => void {
  const card = ui.card(ui.settings.section(el, 'Card'), { title: 'Reading list', icon: 'file-text' });
  ui.statusText(card.body, 'Synced a minute ago', 'success');
  ui.button(card.footer, { text: 'Open', onClick: () => void ui.notice('Opened Reading list') });

  const warning = ui.card(ui.settings.section(el, 'Card that needs attention'), { title: 'Which folder?', icon: 'circle-help', tone: 'warning', attention: true });
  ui.choiceList(warning.body, {
    label: 'Folder',
    options: [{ value: 'notes', text: 'Notes', key: '1' }, { value: 'archive', text: 'Archive', key: '2' }],
    onChange: (v) => void ui.notice(`Picked ${v}`),
  });

  // Without `onToggle` a disclosure card opens and closes itself.
  const more = ui.disclosure(ui.settings.section(el, 'Disclosure'), { title: 'About this list', summary: 'Notes and links', open: true });
  ui.badge(more.lead, '1', 'accent');
  ui.keyValue(more.body, [
    { key: 'Folder', value: 'Notes/Lists' },
    { key: 'Kinds', value: ['note', 'link'], isNew: (k) => k === 'link' },
    { key: 'Secrets', value: [], empty: 'None' },
  ]);

  // Only shown here: a page of your own opens the step, and reports it to the tab's history.
  ui.breadcrumbs(ui.settings.section(el, 'Breadcrumbs'), {
    items: [{ id: 'garden', text: 'Garden' }, { id: 'beds', text: 'Beds' }, { id: 'roses', text: 'Roses' }],
    onSelect: (id) => ui.notice(`Open ${id}`),
  });

  // A table of contents: a panel that folds from its head beside a wide page, ticks beside a narrow one.
  const contents = ui.toc(ui.settings.section(el, 'Table of contents'), {
    items: [{ id: 'card', text: 'Card' }, { id: 'disclosure', text: 'Disclosure', level: 2 }, { id: 'code', text: 'Code block' }],
    active: 'card',
    onSelect: (id) => contents.setActive(id),
  });

  drawPeek(el);

  ui.codeBlock(ui.settings.section(el, 'Code block'), "const card = ui.card(el, { title: 'Reading list', icon: 'file-text' });\nui.statusText(card.body, 'Synced a minute ago', 'success');", { label: 'Card code' });

  ui.diff(ui.settings.section(el, 'Changed lines'), [
    { kind: 'gap', count: 4 },
    { kind: 'same', text: '## Reading list' },
    { kind: 'removed', text: 'Two notes to read.' },
    { kind: 'added', text: 'Three notes to read.' },
  ], {
    label: 'Changes to the reading list',
    lineAction: { icon: 'copy', label: 'Copy this line', onClick: (at) => void navigator.clipboard.writeText(at.line.text) },
    onLine: (at) => { if (at.line.kind === 'added') ui.threadText(at.under(), 'A place under a line, for a remark.'); },
  });

  const heading = ui.sectionHeading(el, { title: 'Collection', extra: '3 items', level: 3 });
  ui.button(heading.actions, { text: 'Refresh', onClick: () => void ui.notice('Up to date') });
  ui.statTiles(el, [{ value: '3', label: 'Items', onClick: () => void ui.notice('3 items') }, { value: '1', label: 'Unread' }]);
  const shares = [{ label: 'Notes', value: 12, text: '12 items' }, { label: 'Links', value: 4, text: '4 items' }];
  ui.pie(el, { label: 'Share of items by kind', slices: shares });
  ui.statusText(el, shares.map((s, i) => `${s.label}: ${ui.pieColor(i)}`).join(', '));
  const grid = ui.mediaGrid(el, { minWidth: 120 });
  for (const title of ['Reading list', 'Ideas']) {
    const item = ui.mediaCard(grid, { art: { title }, title });
    ui.rating(item.body, { value: 4 });
    ui.figures(item.body, [{ text: '12', label: 'Notes', icon: 'file-text' }]);
    ui.button(item.footer, { text: 'Open', onClick: () => void ui.notice(`Opened ${title}`) });
  }
  ui.artwork(ui.mediaGrid(el, { layout: 'strip', minWidth: 80 }), { title: 'No cover', onClick: () => void ui.notice('No cover yet') });
  ui.monthGrid(ui.settings.section(el, 'Month'), { month: new Date(), events: (day) => (day.endsWith('-15') ? [{ title: 'Review', lead: '9:00' }] : []) });
  // One number a day, with a day picked: a count to click through to a list.
  const counted = ui.settings.section(el, 'Month of counts');
  ui.monthGrid(counted, { month: new Date(), oneLine: true, max: 1, picked: `${new Date().toISOString().slice(0, 7)}-16`, events: (day) => (/-(02|09|16)$/.test(day) ? [{ title: '4', tooltip: '4 finished' }] : []) });

  const talk = ui.thread(ui.settings.section(el, 'Thread'));
  talk.event('Nov 26, 9:00 AM · Item added');
  const asked = talk.entry();
  ui.threadText(ui.card(asked.el, { compact: true, title: 'Ada', icon: 'user' }).body, 'Should this go in the archive?');
  const answer = asked.replies().entry();
  ui.threadText(ui.card(answer.el, { compact: true, title: 'You', icon: 'user', tone: 'accent' }).body, 'Not yet.\nAfter the review.');

  const chat = ui.chat(ui.settings.section(el, 'Chat'));
  chat.system('Nov 26, 9:00 AM · Item added');
  const question = chat.message({ author: 'Ada', icon: 'user', meta: '9:02 AM' });
  ui.threadText(question.body, 'Should this go in the archive?');
  ui.threadText(chat.message({ side: 'end', meta: '9:05 AM' }).body, 'Not yet.');

  const room = ui.chat(ui.settings.section(el, 'Chat, flat'), { look: 'flat' });
  const built = room.message({ author: 'Marcus', role: 'Engineer', face: { text: 'Marcus', color: 'blue' }, meta: '9:31 AM' });
  ui.threadText(built.body, 'The map works, the list is next.');
  built.fold({ summary: 'Edited 3 files, ran 2 commands' }).body.system('Edited map.ts');
  built.reactions([{ emoji: '👍', count: 1, mine: true, label: 'You' }]);
  ui.threadText(room.message({ side: 'end', author: 'You', face: { text: 'You' }, meta: '9:40 AM' }).body, 'Keep the old page until this is done.');

  // What a message names, a choice between drawings, and a long text cut to its first lines.
  ui.linkCard(el, { icon: 'list-todo', title: 'APP-12 Show the packing list', meta: 'Working', onClick: () => ui.notice('Opens the ticket') });
  ui.pictureChoice(el, {
    label: 'Which layout?',
    options: ['One list', 'A card per person'].map((label) => ({ label, draw: (at) => void ui.card(at, { title: label, compact: true }).body.append('Tent, stove, map') })),
    onPick: (i) => ui.notice(i ? 'A card per person' : 'One list'),
  });
  const long = el.createDiv({ text: 'Each person has a card with what they carry. '.repeat(20) });
  ui.clip(long, { lines: 3 });
  // Many drawn at once are measured together: `later` on each, then one `clipNow`.
  for (const who of ['Sam', 'Alex']) ui.clip(el.createDiv({ text: `${who} packs the rest. `.repeat(30) }), { lines: 2, later: true });
  ui.clipNow();

  // An address bar: a location at rest, a box with grouped results once clicked.
  const shelfNames = ['Reading list', 'Ideas'];
  const bar = ui.omnibox(ui.settings.section(el, 'Address bar'), {
    icon: 'file-text',
    onQuery: (q) => bar.setResults([{ title: 'Shelves', rows: shelfNames.filter((n) => n.toLowerCase().includes(q.toLowerCase())).map((title) => ({ title, icon: 'file-text' })) }]),
    onChoose: (row) => void ui.notice(`Opened ${row.title}`),
  });
  bar.locationEl.setText('Reading list');

  // Rows in a narrow pane, a table where there is room: drawn again as the panel is resized across a width.
  const shelves = [{ name: 'Reading list', notes: '12' }, { name: 'Ideas', notes: '4' }];
  const layout = ui.responsive(ui.settings.section(el, 'Responsive layout'), {
    render: (area, format) => {
      if (format === 'narrow') for (const s of shelves) ui.listRow(area, { title: s.name, meta: s.notes });
      else ui.table(area, { columns: [{ key: 'name', title: 'Shelf', cell: (s) => s.name }, { key: 'notes', title: 'Notes', cell: (s) => s.notes }], rows: shelves });
    },
  });
  // Cards side by side that re-wrap by themselves.
  const wrapping = ui.columnGrid(ui.settings.section(el, 'Column grid'), { min: 200 });
  for (const s of shelves) ui.card(wrapping, { title: s.name, compact: true });
  // A list and the shelf it opens: side by side, or one at a time with Back when the pane is narrow.
  const md = ui.masterDetail(ui.settings.section(el, 'List and item'), { onBack: () => md.setOpen(false) });
  for (const s of shelves) ui.listRow(md.master, { title: s.name, onClick: () => { md.detail.setText(s.name); md.setOpen(true); } });
  // One thing from the page, at its right edge. A plugin passes its view as `page`, and closes it when the page goes.
  let drawer: DrawerHandle | null = null;
  const closeDrawer = () => {
    drawer?.destroy();
    drawer = null;
  };
  const opener = ui.button(ui.settings.section(el, 'Drawer'), {
    text: 'About the reading list',
    onClick: () => {
      const close = () => {
        closeDrawer();
        opener.el.focus();
      };
      drawer = ui.drawer({ label: 'Reading list', page: el.parentElement!, onClose: close });
      drawer.head.createDiv({ text: 'Reading list' });
      ui.button(drawer.head, { variant: 'icon', icon: 'x', label: 'Close', onClick: close });
      ui.keyValue(drawer.body, [{ key: 'Folder', value: 'Notes/Lists' }]);
    },
  });
  // The same watch on an element of your own, to change something without redrawing it.
  const status = ui.statusText(el, `Format: ${layout.format}`);
  const watch = ui.watchFormat(layout.el, (format) => status.setText(`Format: ${format}`));
  return () => {
    layout.stop();
    md.stop();
    closeDrawer();
    watch.stop();
  };
}

/** A card that lists two of its five notes: a rest of the pointer, or its last line, grows it to all of them. */
function drawPeek(el: HTMLElement): void {
  // A part newer than the app it runs in is not there: leave its section out rather than break the page.
  if (!ui.peek) return;
  const notes = ['Reading list', 'Ideas', 'Packing for the trip', 'Questions for Ada', 'Recipes to try'];
  const draw = (parent: HTMLElement, count: number) => {
    const card = ui.card(parent, { title: 'Pinned notes', compact: true });
    for (const title of notes.slice(0, count)) ui.listRow(card.body, { title, icon: 'file-text' });
    return card;
  };
  const card = draw(ui.settings.section(el, 'Card that grows'), 2);
  const more = ui.button(card.body, { text: `+${notes.length - 2} more`, variant: 'link' });
  ui.peek(card.el, { label: 'All pinned notes', draw: (parent) => void draw(parent, notes.length), triggers: [more.el] });
}
