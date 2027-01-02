# Helenite design system

Helenite gives plugins a set of ready-made UI parts (buttons, tables, modals, settings rows and so on) through a module named `helenite`. Use them instead of building your own: they look right in every theme and behave the same everywhere.

To see every part running, open **Settings, Design system**. Each part is shown live next to the code that makes it.

For restyling, see [STYLING.md](./STYLING.md). A working plugin that uses every part, with no stylesheet of its own, is in [catalog/plugins/sample-design-system](../../catalog/plugins/sample-design-system/README.md).

New to building for Helenite? Start with the developer guide, [docs/dev](../dev/README.md): it scaffolds a plugin, theme or project app (`node packages/create-helenite/bin.mjs`) and explains where these parts fit.

## Types

The types live in the package `@helenite/types`, published to npm (`npm install -D @helenite/types`). In this repository, build it:

```
pnpm --filter @helenite/types build
```

That writes `packages/types/helenite.d.ts`, a `declare module 'helenite'` file. Include it in your plugin's `tsconfig.json` (`"include": ["src", "<path>/helenite.d.ts"]`).

## Import

```ts
import { ui, version } from 'helenite';
```

`version` is the running Helenite version (`0.1.0` today). The public types are exported from the same module, type-only: `ButtonOptions`, `ButtonHandle`, `TableOptions`, `TableColumn`, `TableGroup`, `Field`, `Tone`, `StateVariant`, `ErrorStateOptions`, `CountBadgeOptions`, `CountBadgeHandle`, `CountBadgeTone`, `AvatarOptions`, `ChipOptions`, `FieldOptions`, `FieldHandle`, `TextInputOptions`, `SearchInputOptions`, `SliderOptions`, `ToggleOptions`, `ToggleHandle`, `DropdownOptions`, `DropdownHandle`, `TabSpec`, `TabsOptions`, `TabsHandle`, `FieldValues`, `CalloutOptions`, `CalloutHandle`, `CalloutTone`, `CardOptions`, `CardHandle`, `CardTone`, `CheckOption`, `CheckListOptions`, `CheckListHandle`, `ChoiceOption`, `ChoiceListOptions`, `ChoiceListHandle`, `ListRowOptions`, `ListRowElement`, `ListRowPicture`, `ListRowAction`, `ListGroupOptions`, `ComposerOptions`, `ComposerHandle`, `PopoverAnchor`, `PopoverCloseReason`, `PopoverOptions`, `PopoverHandle`, `CodeBlockOptions`, `DiffLine`, `DiffLineAction`, `DiffLineKind`, `DiffOptions`, `DiffPlace`, `KeyValueRow`, `ThreadOptions`, `Thread`, `ThreadEntry`, `Pane`, `PaneRegion`, `PaneOptions`, `PaneWatch`, `MenuItemSpec`, `MenuOptions`, `MenuButtonOptions`, `MenuHandle`, `ActionId`, `ActionOptions`, `SubpageLink`, `ConfirmOptions`, `PromptOptions`, `ChooseOptions`, `FormOptions`, `DialogOptions`, `DialogAction`, `DialogContext`, `DialogSidePanel`, `NoticeOptions`, `NoticeHandle`, `PaneHeaderAction`, `SettingsCardOptions`, `SettingsCardHandle`, `SettingsCardStatus`, `VaultScope`, `VaultScopeKind`, `VaultScopeOptions`, `VaultScopeHandle`.

`inbox` is the embeddable Agent inbox, with its types `InboxItem`, `InboxFilter`, `InboxProvider`, `InboxKind`, `InboxMountOptions`, `InboxHandle`, `InboxOrigin`, `InboxSource`, `InboxAnswer`, `InboxRowAction` and `InboxAsk`. See [The inbox](../dev/plugins.md#the-inbox).

`helenite` is provided by Helenite at run time. Mark it external in your bundler (like `obsidian`). Obsidian itself has no such module, so `require('helenite')` throws there.

## Plugins that run in Obsidian too

Guard the require, and fall back to plain Obsidian UI when it fails:

```ts
let hel: typeof import('helenite') | undefined;
try { hel = require('helenite'); } catch {}

if (hel) hel.ui.notice('Saved', { kind: 'success' });
else new Notice('Saved');
```

## Manifest

Say which Helenite versions your plugin works with:

```json
{ "id": "my-plugin", "helenite": "^0.1.0" }
```

If the manifest already has a `helenite` object, put the range in its `version`:

```json
{ "helenite": { "version": "^0.1.0" } }
```

Supported ranges: an exact `x.y.z`, `>=x.y.z`, and `^x.y.z`. For `0.y.z`, `^0.1.0` means 0.1.0 or later but below 0.2.0. Any other form is refused as unreadable. If the range is not met, the plugin is not loaded, and a notice explains why.

## Parts

The parts that draw into the page (button, segmented, table, the states, badge, dot, status text, count badge, chip, avatar, swatch, QR code, picker grid, the form controls, tabs, toolbar, callout, card, disclosure, check list, choice list, list row and group, link card, picture choice, table of contents, composer, key-value list, code block, thread, chat, address bar (omnibox), floating button, floating box, action, menu button, the settings parts) take the element to draw into as their first argument and append to it; `ui.paneHeader` puts itself first in its pane. `ui.popover` and `ui.peek` take their anchor first. Modals take `app` first, `ui.menu` takes an event or point, and `ui.notice` takes only its text.

### ui.button

```ts
const save = ui.button(el, { text: 'Save', variant: 'primary', onClick: async () => { await store.save(); } });
save.setDisabled(true);
```

Variants: `default`, `primary`, `danger`, `link`, `icon`. An icon button needs a `label` (it becomes the accessible name). When `onClick` returns a promise, the button shows busy until it settles and ignores clicks meanwhile. A busy button keeps its colour and size, and after 200 ms a spinner takes the place of its icon and text. The handle has `setText`, `setDisabled`, `setBusy` and `setPressed`.

### ui.segmented

```ts
ui.segmented(el, { label: 'View:', value: 'list', options: [{ value: 'list', text: 'List' }, { value: 'grid', text: 'Grid' }], onChange: (v) => show(v) });
```

One choice from a few. Use it for a view or a scope, not for a long list.

An option may take an `icon` (a Lucide name). That segment then shows only the icon, and its `text` becomes the segment's accessible name and tooltip. A group with no visible `label` takes `ariaLabel` for its accessible name:

```ts
ui.segmented(el, { ariaLabel: 'Board or list', value: 'board', options: [{ value: 'board', text: 'Board', icon: 'kanban' }, { value: 'list', text: 'List', icon: 'list' }], onChange: (v) => show(v) });
```

### ui.projectFilter

```ts
ui.projectFilter(header, { project: 'Garden', value: state.scope, onChange: (scope) => go({ scope }) }); // 'this' | 'all'
ui.projectFilter(header, { readOnly: true }); // a page that always covers every project
```

Which projects a page shows, for a view that holds more than one: a button with a folder icon and the project's name, or a folders icon and "All projects". It opens a menu with the two, the current one checked. Put it first in the header (first in the second row when narrow); the whole page follows it. It looks the same at every width: a long name is cut with an ellipsis and its tooltip says it whole.

It keeps no state. `onChange` gets the other choice: keep it in the view's state (`leaf.setViewState`), so Back and Forward walk it, and draw the filter again with the new `value`. `readOnly: true` draws a plain "All projects" label in the filter's place, for a page that cannot be narrowed. Returns the element.

### ui.table

```ts
ui.table<Plugin>(el, {
  columns: [{ key: 'name', title: 'Name', cell: (p) => p.name }, { key: 'version', title: 'Version', fit: true, cell: (p) => p.version }],
  rows: plugins, empty: 'No plugins installed.',
  actions: (p, cell) => ui.action(cell, 'configure', { onClick: () => open(p) }),
});
```

A column's `cell` returns the text, or returns nothing and fills the `td` itself. Pass `groups` (`{ title, rows }`) instead of `rows` for grouped tables, and `onRowClick` to make rows clickable. `setRows` / `setGroups` on the handle redraw it. `empty` is shown when there are no rows.

Headers are one line, and a cell breaks a word only when that word alone is wider than the table can give it, so no column is squeezed into "Ver/sio/n". Mark a column of short values (a version, a toggle, a dropdown, a button) `fit: true`: it is as wide as its content and never wraps, and the column with long text (a name and description) takes the rest of the width.

### ui.emptyState, ui.loadingState, ui.errorState

```ts
ui.emptyState(el, 'Nothing here yet.');
ui.loadingState(el);                       // "Loading…" with a spinner
const up = ui.loadingState(el, 'Uploading', { progress: 0 }); // a progress bar instead
up.setProgress(0.4);                        // 0 to 1; setProgress(undefined) goes back to the spinner
ui.errorState(el, 'Could not load.', retry); // adds a "Try again" button when retry is given
ui.emptyState(el, 'No accounts yet.', { variant: 'inline' });
ui.errorState(el, 'Could not connect.', retry, { variant: 'inline', retryLabel: 'Reconnect' });
```

Draw `loadingState` as soon as a wait starts, and keep `emptyState` for data that has been read and holds nothing: a view that says "No tickets" while it is still reading is wrong. A loading line becomes visible only after 200 ms, so a fast load never flashes it (`delayMs` changes the wait; `0` shows it at once). Redrawing it starts the wait again, so leave the one on screen in place while the same load runs; a view that has to redraw meanwhile keeps one `const line = ui.loadingLine()` and calls `line.draw(el, 'Loading…')` on each redraw (and `line.clear()` once loaded). When the read fails, say so with `errorState` and a retry.

`variant` says where the state sits:

| Variant | Looks like | Use it in |
| --- | --- | --- |
| `centered` (default) | Centred, with padding | A page or a large panel |
| `inline` | A left-aligned description line (the empty state also carries Obsidian's `setting-item-description`) | A settings list |
| `pane` | Left-aligned, small (the empty state also carries Obsidian's `pane-empty`) | A sidebar pane |

### ui.badge, ui.statusDot, ui.statusText

```ts
ui.badge(el, 'Beta', 'accent');
ui.statusDot(el, 'success', 'Connected');  // the label is read by screen readers
ui.statusDot(el, 'warning', 'Waiting for you', { pulse: true });
ui.statusText(el, 'Not signed in', 'danger');
```

Tones: `default`, `accent`, `danger`, `success`, `warning`. The element `statusText` returns also has `setTone(tone)`, for a status that changes (set its text with `setText`). `pulse` makes a dot blink slowly (not when the system asks for reduced motion); keep it for something waiting on the user.

Status text in a status bar item (`ui.statusText(this.addStatusBarItem(), '')`) takes the status bar's font size and tabular figures, so a countdown does not shift as it ticks; a plugin needs no CSS for it.

### ui.avatar

```ts
ui.avatar(el, { text: 'Ada Lovelace' });           // reads "AL", announced as "Ada Lovelace"
ui.avatar(el, { text: 'CC', size: 'small' });      // initials as given
ui.avatar(el, { text: 'Marcus', color: 'blue' });  // tinted, to tell people apart
```

A person or an agent as initials in a circle. `size` is `small` (20px), `medium` (28px, the default) or `large` (40px). A name is cut to the first and last word's initial; one word of one or two characters, or a count such as `+12`, is shown whole, a longer word by its first character; letters are drawn in capitals; empty text reads `?`. `color` tints the circle with a theme colour (`red`, `orange`, `yellow`, `green`, `cyan`, `blue`, `purple` or `pink`); it is grey without one. The whole text is the avatar's accessible name and tooltip, so pass the full name when you have it.

### ui.swatch

```ts
ui.swatch(td, { kind: 'color', value: 'var(--color-red)', label: '--color-red' });
ui.swatch(td, { kind: 'radius', value: 'var(--radius-m)', label: '--radius-m' });
ui.swatch(td, { kind: 'size', value: '12px', label: '--size-4-3' });          // a bar that long
ui.swatch(td, { kind: 'font-weight', value: '700', label: '--font-bold' });   // "Aa" at that weight
```

One CSS value on show, for a token table or a theme picker. `kind` is `color` (any background, so a gradient too), `radius`, `shadow`, `size`, `font-family`, `font-size` or `font-weight`; `value` is written out or a `var(--token)`, and one CSS cannot read draws nothing (a font kind still shows plain "Aa"). A swatch is a 28px square, a `size` a bar on a 64px track (a longer length fills it), a font "Aa" in a 40px box that clips a very large size. `label` is its accessible name; the tooltip is the value, or `title`. Returns the element.

### ui.qrCode

```ts
ui.qrCode(el, { text: 'https://ana.helenite.app/reading-list', label: 'Open Reading list on your phone' });
ui.qrCode(el, { text: address, label: 'Open this page on your phone', size: 240 });
```

A QR code for a phone's camera, usually of an address. It is drawn on the spot, so the text goes nowhere. It is dark on white in every theme, with the white edge a reader needs; `size` is its width and height in px with that edge (default 176), and it shrinks in a narrower place. `label` says what the code opens, for a screen reader: put the address itself beside the code as text or a link, for someone who is already on the phone. A long text makes a finer code, so give one over about 200 characters a larger `size`; over 2,331 bytes throws a `RangeError`. Returns the element.

### ui.pickerGrid

```ts
const colors = ui.pickerGrid(el, {
  label: 'Colour',
  options: [{ value: 'red', label: 'Red', color: 'var(--color-red)' }, { value: 'blue', label: 'Blue', color: 'var(--color-blue)' }],
  value: 'blue',
  onChange: (v) => paint(v),
});
ui.pickerGrid(el, { label: 'Icon', options: [{ value: 'home', label: 'Home', icon: 'home' }, { value: 'code', label: 'Code', icon: 'code' }], onChange: (v) => use(v) });
colors.setValue('red'); // no onChange
```

One icon or colour picked from a grid. Each option has a `value`, a `label` (the cell's accessible name and tooltip) and an `icon` (a Lucide name) or a `color` (any CSS background, drawn as a round dot). It is a radio group with one Tab stop (the checked cell, else the first): Left and Right move and pick, wrapping; Up and Down move a row, wrapping too; Home and End jump to the first and last cell; a click picks. `onChange` gets the new value and is not called for the cell already checked. `value` may be left out (nothing checked); values are compared with `===`. `label` names the group; in a `ui.field` control the field's label does. The handle has `el` and `setValue`. For a few text choices use `ui.segmented`; for rows with details, `ui.choiceList`.

### ui.meter

```ts
ui.meter(el, { label: 'Context', value: 20, text: '40k / 200k', tone: 'success' });
ui.meter(el, { label: '5h', value: 95, text: '95%', tone: 'danger', title: 'Resets at 14:00' });
ui.meter(el, { label: 'Context', text: '40k' }); // no value: no bar
ui.meter(el, { layout: 'stacked', label: 'Weekly', value: 75, text: '75% used', sub: 'resets in 3d', tone: 'warning' });
ui.meter(td, { layout: 'bar', label: 'llama3', value: 40, tone: 'accent' }); // only the bar
ui.meter(el, { layout: 'ring', label: 'Codex', value: 40, text: '40% used', tone: 'accent' }); // only a small ring
ui.meter(el, { layout: 'stacked', label: 'Session', value: 64, text: '64% used', mark: 47, markText: '47% of the time passed' }); // a tick at 47%
```

How full something is: a quota, a budget, a context window. `value` is 0 to 100 (clamped); `tone` colours the fill (`default` is muted). `layout` is `inline` (the default: the label, a short bar, the reading on one line), `stacked` (label and reading above a full-width bar), `bar` (only the full-width bar, for a table cell) or `ring` (only a small ring, for an icon-sized place). `sub` adds a faint line under an inline or stacked meter. `mark` (0 to 100, clamped) draws a tick across the bar at another share of it, such as how much of a quota's time has passed; say what it means in `markText`, which a screen reader hears after the reading. A ring has no mark. With a value the bar is a `progressbar` for screen readers, named by the label and read as the `text`; without one there is no bar, only the words (a `bar` with no value draws nothing, a `ring` an empty ring named by the label and `text`). Returns the element. It does not update: redraw it when the reading changes. For work in progress use `ui.loadingState` with `progress`.

### ui.sizeBox

```ts
const box = ui.sizeBox(() => stage, { label: 'Text size', smallerLabel: 'Smaller text', largerLabel: 'Larger text', onSmaller: smaller, onLarger: larger, onReset: reset });
box.show('18', { atMin: false, atMax: false });
```

The small box over a page or a note that says its size, with a button to make it smaller, one to make it larger and Reset. It sits in the top end corner of the element `parent` returns (which gets the class `hel-size-box-host`). `show` draws it (or keeps it) and starts its time again: it goes after 2 seconds, and stays while the pointer is on it. `atMin` and `atMax` turn a button off at the end of a range. The handle has `el` (the box while shown), `show` and `remove`: call `remove` when the page it speaks of changes or closes.

### ui.board

```ts
el.addClass('hel-board-page'); // the container fills the pane; the board takes what is left
const b = ui.board(el, { label: 'Tickets', onDragStart: () => hold(), onDragEnd: () => release(), onDrop: (id, lane, index) => move(id, lane, index) });
const todo = b.lane({ id: 'todo', label: 'To do' });
ui.statusText(todo.head, 'To do');
ui.badge(todo.head, '1');
const c = todo.card({ id: 'T-1', title: 'Fix the login', tone: 'warning', onOpen: () => open('T-1') });
ui.badge(c.meta, 'P1', 'warning');
ui.chip(c.meta, 'Needs your reply', { tone: 'warning' });

const done = b.lane({ id: 'done', label: 'Done', title: 'Done', onTitleClick: () => rename('done') });
const d = done.card({ id: 'T-2', check: { checked: true, label: 'Mark as not done', onToggle: (checked) => setDone('T-2', checked) } });
await MarkdownRenderer.render(app, text, d.content, path, component);
ui.moreButton(d.actions, () => cardItems('T-2'), 'Card options');
ui.button(done.footer, { text: 'Add a card', icon: 'plus', variant: 'link', onClick: () => add('done') });
```

A kanban board: a fixed-height row of lanes that scrolls sideways, each lane with a head slot and its own scrolling list. `lane()` returns `{ el, head, list, footer, card }`; `card()` returns a `ui.card` handle (compact; `body`, `footer`, `setTone`) with `content`, `actions` and `meta`. Draw an empty state or a "Load more" button into `list`.

A lane's `title` is drawn first in its head and wraps when long; `onTitleClick` makes it a button. Draw a count and a menu button (class `hel-toolbar-end` for the far end) into `head` after it. The lane's `footer` is for an "Add a card" button: it sits under the cards of a short list and stays in view under a long one.

A card has a row for what it says: `check` draws a done checkbox (`checked`, its accessible `label`, `onToggle(checked)`), `content` takes text or rendered markdown with the margins at its edges trimmed, and `actions` holds buttons at the far end. The checkbox and actions stay level with the first line. `meta` is a wrapping row for chips and badges under it. Like a drop, a tick only reports: change your data and redraw.

With `onOpen` a click anywhere on the card but a control opens it. For the keyboard and screen readers the card also gets an open button (unseen, first in its tab order, named by `label`, else the title, else the content's text). The button sits beside the checkbox and other controls rather than around them, so each stays reachable; pass `label` when the title alone does not say which card it is.

With `onDrop` the cards can be dragged (`draggable: false` keeps one still). The board outlines the lane under the pointer, dims the dragged card, and reports a drop as the card's id, the lane's id and the place: before the first of that lane's cards whose middle is below the pointer, not counting the dragged one (the top for a drop on the lane's head, the end for one on its footer). It does not move anything itself: change your data and redraw. A redraw during a drag would take the card away, so hold redraws from `onDragStart` until `onDragEnd`, which runs once per drag, before `onDrop`. Dragging has no keyboard equivalent, so offer another way to move a card (its `onOpen` view, a menu).

### ui.barChart

```ts
ui.barChart(el, {
  label: 'Cost per day',
  buckets: [
    { key: '2026-11-24', value: 1.2, title: '2026-11-24: $1.20' },
    { key: '2026-11-25', value: 0, title: '2026-11-25: no calls' },
  ],
});
```

A column chart: one column per bucket, in the order given, scaled to the largest value. A non-zero bucket always shows (at least 2px tall); zero, negative or non-finite values draw no bar. `title` is the column's tooltip and `key` its `data-key`; the first and last `key` are written under the baseline. `label` names the chart for screen readers (it is an `img`, so the columns are not read: put the figures that matter in text or a `ui.table` beside it). Returns the element. It does not update: redraw it when the data changes.

`target: { value, label, over? }` draws a dashed line at `value` with `label` at its right end, and the scale always leaves room for it. Bars above `over` (default `value`) take the warning colour. The label is part of the chart's accessible name.

```ts
ui.barChart(el, { label: 'Full test run', buckets, target: { value: 180, label: 'target 3m00' } });
```

A sortable table: mark columns `sortable`, pass `sort: { key, dir }` and `onSort(key)`; you sort the rows and redraw (or `setSort` and `setRows`). `fixed` with a `width` on each column keeps columns still as rows change, `minWidth` scrolls the table sideways in a narrow pane, `align: 'end'` is for numbers, `truncate` cuts a long column. `rowLevel` with a `tree` column draws a tree, and `rowMuted` dims rows. A bar chart's `onSelect` makes each column with a value a button, `labels: 'all'` names every column and a bucket's `muted` marks one not reached yet.

### ui.artwork, ui.mediaGrid, ui.mediaCard

```ts
const grid = ui.mediaGrid(el);                       // or { layout: 'strip', minWidth: 120 }
const card = ui.mediaCard(grid, { art: { title: 'Heat', src: posterUrl, onClick: open }, title: 'Heat' });
ui.rating(card.body, { value: 4.5 });
ui.button(card.footer, { text: 'Search', onClick: search });
```

Things with artwork: films, books, albums. `artwork` draws the 2:3 picture alone (the title when there is no `src`; in an app frame the URL must be in the app's `net` origins). A `mediaCard` is a card led by one: `layout: 'row'` for search results, `plain` without a ring, `selected` while something is open for it, `focused` for a card a link led to. It returns the card handle plus `art`.

### ui.pie, pieColor

```ts
ui.pie(el, { label: 'Share of the cost by model', slices: [{ label: 'Opus 5.5', value: 5.1, text: '$5.10' }, { label: 'Sonnet 5.6', value: 1.3, text: '$1.30' }] });
```

A small pie (56px; set `--hel-pie-size` for another) of each slice's share. Hovering, focusing or tapping a slice brings only that slice forward, 10% bigger than the pie, with its `label`, `text` and share beside it. Each slice is focusable and named for a screen reader. Slices are coloured by their place: four colours, then grey. `pieColor(i)` gives the colour of slice `i`, for a legend (`ui.swatch`). A value of zero draws no slice and keeps its place's colour. It does not update: redraw it when the figures change. Returns the element.

### ui.figures, ui.rating, ui.statTiles

`figures(el, [{ text, label, icon, onClick }], { columns: 2 })` draws small figures such as ratings, each with a Lucide icon name or a node, linked when it has `onClick`. `rating(el, { value, max })` is a read-only star rating. `statTiles(el, [{ value, label, title, onClick, art }])` is a row of headline numbers; `art(tile)` draws something beside a number, such as a `pie`.

### ui.sectionHeading

`sectionHeading(el, { title, extra, level, icon })` draws a page (1), section (2) or part (3) title and returns `{ el, titleEl, actions }`; draw buttons into `actions`. `icon` (a Lucide name) puts a muted icon before the title, for a group of rows named by where they come from (the Agent inbox's Chats, Tickets, Agents and Apps).

### ui.monthGrid

```ts
ui.monthGrid(el, { month: new Date(), events: (day) => byDay.get(day) ?? [], max: 3 });  // day is "YYYY-MM-DD"
```

A month in a week grid. Each event is `{ title, lead, tooltip, onClick }`. Days are all the same height; a day with more than `max` events shows "+N more", which opens them all in a popover. It does not move between months by itself: redraw it from your own buttons. `picked` ("YYYY-MM-DD") marks a day, and `oneLine` draws each event as one centred line on lower days, for a count a day.

### ui.countBadge

```ts
const unread = ui.countBadge(tabHeader, 3, { label: 'unread' }); // read as "3 unread"
unread.set(0);  // hidden at 0
unread.set(12); // "9+": above `max` (default 9) it shows max and a plus
```

It is a `role="status"` live region: screen readers hear the exact count with the label ("12 unread"), not "9+".

`pulse: true` blinks it like a pulsing dot. `tone` is `accent` (the default) for a plain count, or `danger` / `warning` for one that wants attention, such as questions waiting on the user. `overlay: true` lays the badge over the parent's top-right corner instead of in the flow (the parent becomes `position: relative`), for a count on an icon such as a ribbon button: the icon stays where it was and the badge takes no clicks. `icon` puts an icon before the number:

```ts
ui.countBadge(row, 2, { tone: 'danger', icon: 'circle-help', label: 'waiting' }); // "2 waiting" with a question mark
```

### ui.chip

```ts
ui.chip(el, 'project');
ui.chip(el, 'draft', { tone: 'accent', title: 'Status', onRemove: () => removeTag('draft') });
ui.chip(el, 'Reading list', { icon: 'file-text' });
```

A tag-like label. `icon` draws a decorative icon before the text, the size of it. With `onRemove` it has an × button; a click removes the chip from the page and then calls `onRemove`.

### ui.field and the input parts

`ui.field` draws a label, a slot for one control (`control`), an optional hint and an error line. An input part drawn into `control` is named by the label and described by the hint, so it needs no `label` of its own.

```ts
const name = ui.field(el, { label: 'Name', hint: 'Shown in the sidebar.' });
ui.textInput(name.control, { value: note.name, onInput: (v) => name.setError(v.trim() ? null : 'Enter a name.') });

const kind = ui.field(el, { label: 'Kind', inline: true });              // label and control on one row
const path = ui.field(el, { label: 'Location', fill: true });             // the control takes the full width
const pick = ui.dropdown(kind.control, { options: [{ value: 'local', text: 'Local' }, { value: 'synced', text: 'Synced' }], value: 'local', onChange: setKind });
const repo = ui.dropdown(el, { options: [{ value: 'all', text: 'All in this vault' }], groups: [{ label: 'This vault', options: [{ value: 'notes', text: 'Notes' }] }, { label: 'Others', options: [{ value: 'site', text: 'Site' }, { value: 'docs', text: 'Docs' }] }], value: 'all', label: 'Repository' }); // headings in the list

const sync = ui.toggle(el, { value: true, label: 'Sync this vault', onChange: setSync });
ui.textInput(el, { secret: true, label: 'API key', onEnter: save });  // a password input
ui.slider(el, { min: 10, max: 30, value: 16, label: 'Font size', onChange: setSize });
ui.searchInput(el, { placeholder: 'Filter plugins', onSearch: (q) => filter(q) });
```

| Part | Returns | Notes |
| --- | --- | --- |
| `field(parent, { label, hint?, inline?, fill? })` | `{ el, control, setError(msg \| null), setHint(text) }` | A control keeps its own width unless `fill: true`: then a text box, dropdown or search box fills the slot (sharing the row with a button drawn beside it), and a multiline box, choice list, check list or picker grid gets a row of its own. Use it for paths, links and lists. `setError` shows the message and marks the control invalid; `null` clears it. `setHint` changes the hint (adding one if the field had none). |
| `textInput(parent, { value?, placeholder?, secret?, type?, label?, onInput?, onEnter?, multiline?, rows?, code? })` | the `<input>` (a `<textarea>` with `multiline`) | `type` is `text` (default), `number`, `date` or `month`; `date` and `month` draw the browser's picker and give `YYYY-MM-DD` or `YYYY-MM` (`""` while incomplete, and no placeholder shows). `secret` hides the text. `multiline: true` makes a box of several lines (`rows`, default 3) for a longer answer; Enter starts a new line there and `onEnter` is not called. Add `code: true` for source code: monospace, never wrapped, no spelling help (Tab still moves focus). |
| `toggle(parent, { value, label, disabled?, hideLabel?, onChange? })` | `{ el, setValue, setDisabled }` | Obsidian's switch (`checkbox-container`) with its label; Space and Enter flip it. `setValue` does not call `onChange`. `hideLabel` keeps the label as the switch's accessible name without showing it, for a row that shows the name elsewhere. |
| `dropdown(parent, { options: [{ value, text }], groups?: [{ label, options }], value?, label?, compact?, once?, onChange? })` | `{ el, setValue, setDisabled }` | Obsidian's `dropdown`, frameless like the New session bar's pickers: no box at rest, a wash on hover, a focus ring, as wide as the chosen option. Add `is-framed` to its `el` for the filled, ringed box (a fill field's dropdown has it already). `compact` is shorter, for toolbars and rows. `groups` adds choices under headings after `options` (which may be empty or hold ungrouped choices first, such as "All"): native `<optgroup>`s, shown in the menu as a non-clickable heading above each group's choices (a menu item with `heading: true`); a group with no options is skipped, and `value`, `setValue` and `onChange` work across groups. Its list opens in the design-system menu (a check on the value, at least as wide as the control), never the native one, so every dropdown looks the same; Obsidian's `DropdownComponent` (a Settings row's `addDropdown`) does too, and so does a project app's, through the host. In `@helenite/ui` and `@helenite/ui-kit`, `selectMenu(select)` gives a `<select>` you made yourself the same list. `once: true` takes a pick for this time only (below). |
| `slider(parent, { min, max, step?, value, label, onChange })` | the `<input type="range">` | `onChange` runs as it moves. |
| `searchInput(parent, { placeholder?, value?, delayMs?, onSearch })` | the `<input>` | In Obsidian's `search-input-container`, with a clear button (a keyboard button too). Typing waits `delayMs` (120) before `onSearch`; Enter, the clear button and Escape (which empties the box) search at once. |

`label` on an input part is its accessible name when there is no visible label; give one whenever the part is not in a field.

#### A pick for this time only

For a picker whose choice is also what the next one starts with (the New session box's model): a choice made with ⌘ held (Ctrl on Windows and Linux) counts once and is not saved. `ui.dropdown` with `once: true` ends its menu with "⌘ click: this time only" and calls `onChange(value, forOnce)`. Keep such a pick apart from what you save, and call `ui.once.mark(el, label, on)` after each change: it rings the picker in the accent colour and adds "this time only" to its name and tooltip. While it is ringed, picking the same choice without the key calls `onChange` too, to keep it. Offer a way back and a way to keep it beside the picker. A setting's own picker does not take it.

```ts
let saved = 'sonnet', now = saved;
const model = ui.dropdown(el, {
  label: 'Model', value: now, once: true, options: [{ value: 'sonnet', text: 'Sonnet' }, { value: 'haiku', text: 'Haiku' }],
  onChange: (v, forOnce) => { now = v; if (!forOnce) saved = v; ui.once.mark(model.el, 'Model', now !== saved); },
});
ui.menu([{ title: 'Codex', onClick: (e) => pick('codex', ui.once.isOnce(e)) }, ...ui.once.hint()], event); // a menu of your own
```

A project app's menus do not say which keys were held, so leave `once` off there.

### ui.tabs, ui.toolbar

```ts
const t = ui.tabs(el, {
  tabs: [{ id: 'installed', text: 'Installed', badge: 12 }, { id: 'browse', text: 'Browse' }],
  value: 'installed',
  onSelect: (id) => drawPanel(id),
});
t.setBadge('installed', 11);   // 0 hides it
t.setValue('browse');          // moves the selection without calling onSelect

const bar = ui.toolbar(el, { label: 'Filters' });  // a role=toolbar row; draw controls into it
ui.searchInput(bar, { onSearch: filter });
ui.button(bar, { text: 'Refresh', onClick: reload });
```

Tabs follow the WAI-ARIA tabs pattern: the arrow keys, Home and End move between tabs. You draw the panel in `onSelect`.

### ui.callout

```ts
ui.callout(el, { tone: 'accent', text: '2 questions are waiting.', action: { text: 'Answer now', onClick: openInbox } });
const err = ui.callout(el, { tone: 'danger', text: '', live: true });
err.hide();
// later
err.setText('Could not create the vault.'); err.show();
```

A banner or an inline message. Tones: `info` (default), `accent`, `warning`, `danger`, `success`. `text` is a string or a `DocumentFragment`. `action` takes `ui.button`'s options and draws a button after the text. `solid: true` fills the banner with the tone's colour (on-accent text, a contrasting action button), for something that must not be missed, such as an agent waiting on the user. `live: true` has screen readers read the text when it changes; use it for an error or status line that updates. The handle has `setText`, `setTone`, `setAction` (replaces the action button; `null` removes it), `hide` and `show`. It is also Obsidian's `callout`, so a theme's callout colours apply.

### ui.card

```ts
const c = ui.card(el, { title: 'Claude Code', icon: 'terminal' });
ui.statusText(c.body, 'Signed in', 'success');
c.setTone('warning');
```

A bordered block with a head (icon and title; hidden when there is neither) and a `body` you draw into. Add actions or a status to `head`. Tones: `default`, `accent`, `warning`, `muted` (a finished or inactive item). `compact` has less padding.

`attention: true` is for a card that waits on the user, such as an agent's question: a thick border and a tint in its tone (`accent`, or `warning` for a permission), the icon in the tone's colour, the interface font at a readable size (set on the card, so a terminal or editor font around it never leaks in; code inside stays monospace), roomier choice-list rows with a tinted pick and key hints in muted text that brighten when a row is hovered, focused or picked, and a focus ring while focus is inside. `sticky: true` keeps it at the top of its scrolling pane, raised by a shadow. `prose: true` is for reading text, such as a section of a guide: the body at the text size on roomier lines, its paragraphs, lists, headings and code blocks spaced evenly, and inline `code` drawn as chips. The handle's `titleEl` is the title element (null without a title); `pulse()` pulses the outline a few times to draw the eye (nothing moves under reduced motion), and `setBusy(true)` ignores the pointer while something it started runs (the card is not faded; the busy button spins).

### ui.popover

```ts
const p = ui.popover(button, { title: 'Rename branch', onClose: (why) => remember(why) });
const name = ui.textInput(p.body, { value: 'main' });
ui.button(p.footer, { text: 'Rename', variant: 'primary', onClick: () => { rename(name.value); p.close(); } });
```

A floating panel at an anchor, for a short question or detail about one thing on screen. It does not block the page; use `ui.dialog` when the user must answer before going on. The first argument is where it opens: an element, a point (`{ x, y }`), a rectangle such as a caret's (`{ left, right, top, bottom }`), or `null` for the middle of the window. It opens under the anchor (`side: 'top'` for above) with their left edges aligned, and stays inside the window: it flips to the other side or the anchor's other edge when it has no room, and its body scrolls when the window is too short. It follows its content, window resizes and, with an element anchor, scrolling (a point or rectangle stays where it was given); call `update()` after an element anchor moves some other way.

Options: `title`, `icon`, `label` (its accessible name when there is no title), `quote` (what it is about, such as the selected text: a `<blockquote>` first in the body, as written), `side`, `trigger` (the control that opens and closes it, for one placed by a point or rectangle), `width` (px, 320), `returnFocus`, `document` (to draw a point in another window) and `onClose`. The handle has `el`, `head`, `body`, `footer` (hidden while empty), `titleEl`, `update`, `setAnchor` (a view that redrew its anchor hands over the new element, then `update()`) and `close`.

Focus moves into it (to its first control, unless you focus one yourself); `focus: false` leaves focus where it is, for a peek that opens on hover. Escape, a click outside it and `close()` close it, and focus goes back to `returnFocus`, or to what had it before, unless the user has moved it elsewhere. Clicks on its anchor, its `trigger`, a menu or a suggestion list do not count as outside, so an anchor or trigger button decides itself what a second click does. One popover is open at a time. `onClose` gets why: `'escape'`, `'outside'` or `'close'`.

### ui.peek

```ts
ui.peek(card.el, {
  label: 'All tasks of Spring garden',
  draw: (el) => drawCard(el, { all: true }), // the same card, with more in it
  triggers: [count],                         // opens it at once on a click or Enter
  id: garden.id,                             // stays open when the view draws itself again
});
```

More of the same thing, in place: rest the pointer on the anchor for a second and it grows over its neighbours, which never move. Use it when a card or tile has more to list than fits, and only when there is more to show; use `ui.popover` for a panel that asks something, and a tooltip for a few words.

`draw(el)` draws the content, and runs again on `update()` and after a redraw. For `mode: 'grow'` (the default) draw the anchor again with more in it: it lies at the anchor's place and width, grows down, or upwards when there is no room below, and the body of a `ui.card` scrolls when it is taller than the window. `mode: 'beside'` opens under or above the anchor instead, titled with `label`, `width` px wide. `label` is always the accessible name. `wait` is the rest in ms (1000).

It closes 0.25 s after the pointer has left both the anchor and it, on Escape, when the anchor is scrolled, and when a drag starts; a drag that starts on it drags the anchor. The hover of a button, a link or a form control in the anchor wins, and so does that of anything `except` (a selector) matches. `triggers` are elements in the anchor that open it at once: they become reachable by Tab, and Enter moves the focus to the first control in it, or to what `focus` (a selector) matches.

In a view that empties and draws itself again, give an `id` that names the thing: call `ui.peek` again for the new anchor, and the open peek goes on there with its content drawn again, its scroll position and its focus kept. Without an `id`, or when the thing is gone, a redraw closes it. The handle has `isOpen()`, `open({ focus })`, `close()`, `update()` and `destroy()`; `onOpen(el)` and `onClose(reason)` report. One is open at a time, together with `ui.popover`: opening either closes the other, but a rest never closes an open popover.

### ui.tooltip (project apps and web pages)

```ts
import { installTooltips, showTooltip, hideTooltip } from '@helenite/ui-kit';
el.title = 'Due Friday';                       // nothing else: every app frame already shows it
showTooltip(card, 'Standup\n09:30 to 09:45', { owner: grid });   // a label at a place, at once
hideTooltip(document, grid);
```

Helenite's hover label where the host's `setTooltip` does not reach. Every project app frame installs it before the app loads (except an embed, whose frame is only as tall as its content, so the browser's own `title` stays there): any `title`, an icon-only button's `aria-label` (a `button`, `[role=button]` or `.clickable-icon` with no text), a `data-tip` and text cut short by an ellipsis or a line clamp show it half a second after the pointer rests, and at once when moving straight on from another. `data-tip=""` turns an element's tip off. A plugin uses `setTooltip`; the host's tooltip there behaves the same.

A label whose words can all be read in its element shows nothing; when some of that text is cut short, the tip is the cut text, under the cut part. An icon-only button always shows its label, and `showTooltip` always shows what it is given. While the pointer is inside an element, its `title` and those of everything around it move to `data-tooltip-title` (so the browser shows none of its own) and come back when the pointer leaves. After a click, key press or scroll the tip stays away until the pointer leaves and returns. `tooltipContent(el, label)` is that rule alone. When to use which hover: the table under [Hovers](../../rules/build-rules.md#hovers).

It has the theme's `.tooltip` look (in `design-system.css`, so a frame has it too), wraps to `min(var(--tooltip-max-width), 100vw - 8px)`, stays 4 px inside every edge of the viewport and goes above its target when there is no room below, so it is never cut at the frame's or pane's border. There is one tip per document, shared by every copy of the part (the frame's and the one an app bundles): showing one replaces the other.

- `installTooltips(root, { delay? })` starts it for an element or a whole document and returns what stops it. A document gets one install: a second does nothing, so an app may call it for when it runs outside Helenite.
- `showTooltip(at, text, { owner?, document? })` shows `text` (lines split by `\n`) at an element or a viewport rectangle `{ left, width, top, bottom }`. The installed tooltip leaves a tip shown with an `owner` alone.
- `hideTooltip(doc, owner?)` hides it; with `owner`, only the tip that owner showed.
- `tooltipPosition(target, tip, view)` is the placement alone, for a test.

`design-check` flags a tooltip drawn by hand (rule `tooltip`).

### ui.toc

```ts
const toc = ui.toc(el, {
  items: [{ id: 'brief', text: 'Brief' }, { id: 'who', text: 'Who they are', level: 2 }, { id: 'notes', text: 'My notes' }],
  active: 'brief',
  onSelect: (id) => scrollTo(id),
  onHide: () => toc.setVariant('ticks'),
});
page.addEventListener('scroll', () => toc.setActive(sectionInView()));
```

A table of contents for a long page. `variant: 'panel'` (the default) is a "Contents" list to put beside the page: its head folds and unfolds it, and `onHide` adds a Hide button for a page that can do without it. `variant: 'ticks'` is for a narrow page: a thin column with a tick per entry, shorter the deeper the entry sits, that shows the whole list over the page while the pointer is on it or focus is in it; `onShow` adds a Show button to that list, to bring the panel back. The part does not measure the page: switch with `setVariant` from your own layout (`ui.watchFormat` or `ui.responsive`).

Each entry is `{ id, text, level }` (`level` 1 is the default; 2 sits under it, and so on). `active` marks the entry the reader is at, with a bar on the rail in the panel and a longer, darker tick; `setActive(id)` moves it and scrolls a long list to keep it in view. `onSelect(id)` runs when an entry is chosen; scrolling the page is yours. Other options: `title` ("Contents"; also its accessible name), `collapsed` (starts folded), `empty` (the line shown with no entries) and `onCollapse` (with it, the head asks and waits for your `setCollapsed`, as `ui.disclosure`'s `onToggle` does). The handle has `el`, `setItems`, `setActive`, `setVariant` and `setCollapsed`.

`dot: { label, tone }` on an entry draws a status dot after its text, such as for a page with something new; `label` is read out with the entry, and `tone` defaults to `accent`.

An entry with `group: true` is a group row: it has a chevron and folds the deeper entries that follow it, up to the next entry at its own level or above. Choosing it folds or unfolds (so do the left and right arrow keys) and does not call `onSelect`. `collapsedGroups` lists the ids of the groups that start folded, and `onGroupToggle(id, collapsed)` runs after the reader folds or unfolds one, so you can keep the state; `setCollapsedGroups(ids)` sets it later. The group holding the active entry is always open. The `ticks` variant folds nothing: its list shows every entry and a group row is a plain label.

```ts
ui.toc(el, {
  items: [{ id: 'sessions', text: 'Sessions', group: true }, { id: 'chat', text: 'Chat', level: 2 }, { id: 'voice', text: 'Voice' }],
  active: 'chat',
  collapsedGroups: saved,
  onGroupToggle: (id, collapsed) => save(id, collapsed),
});
```

### ui.breadcrumbs

```ts
const trail = ui.breadcrumbs(el, {
  items: [{ id: 'agents', text: 'Agents' }, { id: 'sessions', text: 'Sessions' }, { id: 'reusable', text: 'Reusable agents' }],
  onSelect: (id) => open(id),
});
```

Where a page sits, on one line: the steps from the top down with a chevron between them. The last item is the current page: normal text, `aria-current="page"`, not a button. The earlier ones are buttons that call `onSelect(id)` (plain text without it). When the line is short the earlier steps shrink to an ellipsis first; the current page keeps its whole width until they are at their minimum. `keep: true` on an item (a chapter number, say) means it is never shortened, so the others give way instead. Every step has its whole text as its `title`, so the tooltip shows it. `label` is the accessible name ("Breadcrumbs"). The handle has `el` and `setItems(items)`; an empty trail is hidden. Opening the page is yours: report it to the tab's history so Back returns.

### ui.disclosure

```ts
const step = ui.disclosure(el, { title: 'Which sync service?', compact: true, onToggle: (open) => step.setOpen(open) });
ui.badge(step.lead, '1', 'accent');
ui.chip(step.lead, 'Sync');
ui.choiceList(step.body, { label: 'Sync service', options: [{ value: 'iCloud', text: 'iCloud' }, { value: 'Dropbox', text: 'Dropbox' }], onChange: (v) => step.setSummary(v) });
```

A card whose head opens and closes its body: one step of an accordion, or details most people do not need. It takes `ui.card`'s options (`title` is required) and returns its handle, plus `lead` (badges and chips before the title), `peek` (content that stays on show while closed), `summaryEl`, `setSummary(text)` and `setOpen(open)`. It starts closed unless `open: true`. A click on the head, or Enter or Space while it has focus, asks for the other state: with `onToggle` the card waits for your `setOpen` (so you can keep one step open at a time), without it the card opens and closes itself. A button, link or form control inside the head keeps its own click. The title wraps; `summary` is one line, shown only while closed.

### ui.checkList, ui.choiceList

```ts
const scopes = ui.field(el, { label: 'Capabilities' });
const caps = ui.checkList(scopes.control, {
  options: [{ value: 'mail', text: 'Mail', detail: 'Read and send mail' }, { value: 'calendar', text: 'Calendar' }],
  value: ['mail'],
  onChange: (v) => save(v),   // ['mail', 'calendar'], in option order
});
caps.value(); caps.setValue([]);

ui.choiceList(el, {
  label: 'Harness',
  options: [{ value: 'claude', text: 'Claude Code', detail: 'Runs in a terminal', icon: 'terminal', tag: 'Recommended', key: '1' }, { value: 'codex', text: 'Codex', key: '2' }],
  value: 'claude',
  onChange: (v) => pick(v),
});
```

`checkList` is a group of checkboxes, each with an optional `detail` line and `disabled`. In a field, the field's label names the group; otherwise pass `label`. `setValue` does not call `onChange`.

In a field, the field's label names a `choiceList` or a `segmented` too. `choiceList` is a list of option rows to pick from inline: one (`onChange` gets the value) or, with `multi: true`, any number (`onChange` gets the values in option order). A row can have a `detail`, `icon`, `tag` and `key`; the arrow keys move between rows, Enter or Space picks, and an option's `key` picks it while the list has focus. `ui.choose` draws its rows with it. The handle has `setValue`, which does not call `onChange`. `indicator: 'radio'` (or `'check'` for a multi list) draws a radio dot or a checkbox before each row, for a list whose pick is a setting rather than an action (the default, `'none'`, suits a list where a pick acts at once, as in `ui.choose`). An option's `preview` draws more about it under its detail (a rendered example of what it would make), inside the row, so it must hold nothing to act on. An option's `badge` (`{ text, tone }`) goes at the end of its row; its `trailing` draws something to act on (a link) in a slot beside the option, outside it, so Tab reaches it and it is not read as part of the option. An option's `tooltip` shows on a hover of its text. An option's `lines` are things it is about (a ticket), each a one-line `ui.linkCard` (`icon`, `title`, `meta`, `tooltip`, `onClick`) that opens it: when any option has one, the whole list is drawn as cards, with the indicator outside each card and the lines inside it, beside the option, so a press on a line opens and does not pick, while a press anywhere else on the card, or on its indicator, picks.

### ui.listRow, ui.listGroup

```ts
const today = ui.listGroup(paneEl, { title: 'Today', count: 3, collapsed: false, onToggle: (c) => remember(c) });
ui.listRow(today.body, {
  title: 'Fix the build', meta: '2m', active: true,
  dot: { tone: 'warning', label: 'Waiting for you', pulse: true },
  actions: [{ icon: 'play', label: 'Resume', onClick: resume }],
  onClick: (e) => open(e),
  menu: () => [{ title: 'Rename', onClick: rename }, 'separator', { title: 'Delete', danger: true, onClick: del }],
});
ui.listRow(today.body, {
  title: 'Keep the sidebar width', sub: '#42 · ana · main', tag: 'Draft',
  status: { text: 'Failing', tone: 'danger', title: '1 of 4 checks failed' },
  chips: ['bug', { text: 'urgent', tone: 'danger' }],
});
const person = ui.listRow(today.body, { title: 'Ada Lovelace', sub: 'Engineer', picture: { icon: 'user' } });
loadPortrait().then((url) => person.setPicture(url));
ui.listRow(today.body, { title: 'Appearance', sub: 'Pick a light or dark base', subMatches: [[16, 20]] });
ui.listRow(today.body, { title: 'Old Maren', sub: description, subLines: 3, tooltip: `Old Maren. ${description}`, picture: { icon: 'image' } });
ui.emptyState(paneEl, 'No open chats.', { variant: 'pane' });
```

Rows for a sidebar pane list. A row has a title and optionally an `icon` (with `iconTone` — `'accent'`, `'success'`, `'warning'` or `'danger'` — `spin: true` for a running state, and `iconLabel` to give it `role="img"` and an accessible name) or in its place a small square `picture` (`{ url?, icon }`: the picture cropped from the top, else `icon` on a quiet background, also when it does not load; it is decoration, hidden from screen readers; when it arrives after the row is drawn, call the row's `setPicture(url)`, which leaves the row in place), a status `dot`, a `tag`, a toned `status` badge with words (`{ text, tone, title }`; `title` is the tooltip), a line of tag `chips` under the row (strings or `{ text, tone, title }`; they share one line, and five or more show three and a "+N" naming the rest in its tooltip), a count `badge` (`{ count, ...countBadge options }`, before the meta), faint `meta` text (at most half the row; a longer one ends in an ellipsis, so put what matters first), a faint second line `sub` (the row's two-line form; see `ui.densityAction`; `subLines`, such as 3, lets it wrap to at most that many lines before an ellipsis, muted so it is read, with the picture or icon at the top beside the title) `subMatches` (the `[start, end)` pairs of `sub` to mark as matches, as `ui.omnibox` rows take them) and icon `actions` (shown on hover, focus, or when the row is `active`, and never over text: a two-line row's second line shortens to make room; an action's `id` becomes its `data-action`). The row's hover text is its title, or `tooltip`: pass the whole text there when `sub` may be cut. A row with several `sub` lines always keeps room for its `actions`, beside the first line. With `onClick` the row can be focused and Enter runs it. `menu` is built fresh on each right-click and opens like `ui.menu`. `obsidianClass: 'tree-item'` also gives the row Obsidian's file-tree classes (`tree-item-self nav-file-title`), so a theme's file-tree look applies; `'nav-file-title'` gives only the `nav-file-*` ones, in a `nav-file` wrapper as Obsidian draws a file row. `listRow` returns the row (a `ListRowElement`).

`listGroup` is a collapsible group: a header with a chevron, the title and an optional `count`, and a `body` to put the rows in. Clicking the header (or Enter) toggles it and calls `onToggle` with the new state. `actions` puts icon buttons in the header, before the count: `{ icon, label, onClick, id?, pressed? }`. They always show, and pressing one does not toggle the group; `pressed` (true or false) makes one a switch. Use `emptyState` with `variant: 'pane'` when a pane has no rows.

### ui.markdownField

```js
const field = ui.markdownField(this.app, el, { placeholder: 'Describe it', rows: 6, onInput: (md) => {} });
field.input.value = '**Hello**'; // read or set the markdown
field.destroy(); // when what shows it closes or redraws

// As a composer's box:
let box;
ui.composer(el, {
  submitOn: 'mod-enter', onSubmit: (md) => {},
  createInput: (parent) => (box = ui.markdownField(this.app, parent, { placeholder: 'Reply' })).input,
});
```

The box for markdown that is not a file (a comment, a description, a prompt), formatted as it is typed by the app's own Live Preview editor. Use it wherever the user writes markdown; only a note's own view edits files. Enter continues a list. `submitOn` names the key the form around it sends on (`'mod-enter'`, the default, or `'enter'`), so that key adds no line. By default (`preview: 'text'`) only formatting is drawn: no images, embeds, callouts, code-block or plugin editor extensions, so it is safe for text someone else wrote. `preview: 'full'` draws what a note would. It needs the app, so it is not in `ui-kit`.

### ui.composer

```ts
const box = ui.composer(el, {
  placeholder: 'Ask anything', hint: 'Enter sends, Shift+Enter starts a new line.',
  onSubmit: async (text) => { await send(text); },
});
box.focus();
```

A text box with a send button. `submitOn: 'enter'` (default) sends on Enter; `'mod-enter'` sends on Cmd/Ctrl+Enter and leaves Enter for new lines. Blank text is not sent. When `onSubmit` returns a promise, the composer is busy until it settles: Send spins and the `hint` line says `busyText` ("Sending…"; `""` keeps the hint). A composer with no hint gets only the spinner. The box is cleared once `onSubmit` returns or its promise resolves; when it throws or rejects, or returns (or resolves to) `false` because nothing was sent, the text stays. An IME's Enter never sends. `allowEmpty: true` sends an empty box too, for a send button that starts something whose text is optional. Other options: `rows` (3), `submitLabel` ("Send"), `submitIcon` (an icon button instead of a text one). The handle has `input`, `setBusy`, `focus` and `clear`.

`alternate: { label, icon?, emptyLabel?, tooltip?, onSubmit }` adds a second button after Send that sends another way, such as "send, and move the ticket on". Cmd/Ctrl+click on Send and Cmd/Ctrl+Shift+Enter run it too. It takes an empty box, and while the box is empty it reads `emptyLabel` (without the icon) when you give one. Set `box.alternate.hidden` where it does not apply: Send and the keys then do what they do without it.

`createInput: (parent) => field` puts another text box in place of the textarea, such as a markdown editor. The callback appends it to `parent` and returns the element that has `value`, `readOnly`, `selectionStart` and `setSelectionRange` and fires `input` and `keydown`. What it appended is drawn as the box (`hel-composer-host`): the textarea's rings and text, at least `rows` lines tall and scrolling past `--hel-composer-max-height` (320px), with a CodeMirror editor's own box reset and image embeds as `--hel-composer-thumb-size` (52px) thumbnails. Showing a placeholder is the caller's job, and so is keeping an editor from inserting a line on the Enter that sends.

`slashCommands: () => [{ name, description? }]` (or a promise of them) turns on a "/" menu: typing "/" at the start of the box lists the commands in a popup (above the box, or below when there is more room there), filtered as you type. Arrow keys move, Enter or Tab inserts `/name ` (it never sends), Escape closes, and a click picks. The function is called once, the first time the menu opens.

### ui.codeBlock

```ts
const code = ui.codeBlock(el, "ui.button(el, { text: 'Save' });", { label: 'Example' });
code.textContent = next;
ui.codeBlock(el, 'npm run build', { label: 'Command', title: 'Shell', onCopy: (text) => navigator.clipboard.writeText(text) });
```

Source code as written: a `<pre>` in the monospace font that never wraps (a long line scrolls sideways) and can be selected; the keyboard can focus it to scroll. The text is never read as HTML. `label` is its accessible name ("Code" by default). Set `textContent` to change what it shows. To cap a long file, give it a `max-height`, and it scrolls both ways. `title` (a language, "Command") and `onCopy` put the code in a frame under a head that shows the title and, with `onCopy`, a Copy icon button at its end; the function gets the code shown and does the copying (in a project app, ui-kit's `copyText`). It still returns the `<pre>`.

### ui.diff

```ts
ui.diff(el, [
  { kind: 'gap', count: 12 },
  { kind: 'same', text: 'Friday: drive up' },
  { kind: 'removed', text: 'Saturday: the long walk' },
  { kind: 'added', text: 'Saturday: the museum first' },
], { label: 'Changes to the plan' });
```

What a change did to a text, one row per line: added lines on a green wash with **+**, removed ones on a red wash with **−**, unchanged ones muted, so colour is never the only sign. A `gap` says how many unchanged lines are left out there. Lines are drawn as text, keep their spaces, wrap to the width there is, and are selected without their signs. It draws the lines you give it and does not compare texts itself. `limit` (200) is how many are drawn at first; a button under them draws as many again. `label` is the list's accessible name ("Changed lines").

```ts
ui.diff(el, lines, {
  lineAction: {
    icon: 'message-square-plus',
    label: 'Comment on this line',
    onClick: (at) => { at.setPicked(true); drawBox(at.under(), at.line); },
  },
  onLine: (at) => { if (notes.has(at.index)) drawNote(at.under(), notes.get(at.index)); },
});
```

`lineAction` puts an icon button at the end of every line. It lies over the text and shows on hover or with the Tab key. Its `onClick` gets the line's place: `line`, `index` (in the lines you gave), `action` (the button), `under()` (an element under the line to draw in; empty it and it takes no room) and `setPicked(true)`, which keeps the button in view while something under the line is open. `onLine` is called with the same place for each line as it is drawn, also for lines the "Show more" button brings, so what belongs under a line can be drawn with it.

### ui.keyValue

```ts
ui.keyValue(el, [
  { key: 'Name', value: 'Letterboxd' },
  { key: 'Connect to', value: hosts, isNew: (h) => !before.includes(h) },
  { key: 'Secrets', value: [], empty: 'None' },
]);
```

A definition list. A value is text, a list of strings (drawn as a list; `isNew` marks items with a "new" badge, accent or, with `newTone: 'warning'`, warning for something to look at twice such as an added permission; `flag: (item) => ({ text, tone })` gives an item a badge of its own instead, such as a warning "not installed"), or a node drawn as given. An empty string or list shows `empty` ("None" by default).

### ui.thread, ui.threadText

```ts
const talk = ui.thread(el);
talk.event('Nov 25, 4:11 PM · Started a session');
const asked = talk.entry();
ui.threadText(ui.card(asked.el, { compact: true, title: 'Agent', icon: 'bot' }).body, 'Which branch?\nmain or next?');
const answer = asked.replies().entry();
ui.threadText(ui.card(answer.el, { compact: true, title: 'You', icon: 'user', tone: 'accent' }).body, 'main');
```

A threaded conversation. `entry()` adds a comment: draw its `ui.card` into the entry's `el`. `replies()` is the list under that entry (the same kind of list, added on the first call after what the entry then holds), indented along a rail. Past `maxIndent` levels (default 3) a replies list stays level with the one above. `event(text)` adds a muted line for something that happened. Anything else, such as a callout or a `ui.composer` for a reply, goes into a list's `el`. `ui.threadText(parent, text)` draws text as written, never as markup: line breaks are kept and long words wrap. The thread does not update itself: empty the container and redraw it.

### ui.chat

```ts
const talk = ui.chat(el);
const early = talk.fold({ summary: 'Started session 32dda9af · Moved to Doing', more: '2 more' });
early.body.system('Preparing');
const asked = talk.message({ author: 'Session 32dda9af', icon: 'bot', meta: '6:24 AM' });
ui.threadText(asked.body, 'Which layout?');
const answer = talk.message({ side: 'end', meta: '6:26 AM' });
answer.quote('Session 32dda9af: Which layout?', () => asked.el.scrollIntoView());
ui.threadText(answer.body, 'A, chat bubbles');
ui.statusText(answer.foot, 'Sent to session 32dda9af');
talk.system('The session ended without closing this ticket.', { tone: 'warning' });
talk.divider('Session 7cd13873 took over');

const room = ui.chat(el, { look: 'flat' });        // more than two people talk
const built = room.message({ author: 'Marcus', role: 'Engineer', face: { text: 'Marcus', color: 'blue' }, meta: '9:31 AM' });
ui.threadText(built.body, 'The map works, the list is next.');
built.fold({ summary: 'Edited 3 files, ran 2 commands · 6m' }).body.system('Edited map.ts');
built.reactions([{ emoji: '👍', count: 1, mine: true, label: 'You', onClick: takeBack }]);
built.replies({ count: 2, face: { text: 'Marcus', color: 'blue' }, onClick: openThread });
room.message({ side: 'end', author: 'You', face: { text: 'You' }, meta: '9:40 AM' });
```

A conversation drawn as chat, for talk between the user and agents. `message()` adds a bubble: `side: 'end'` is the reader's own (right, accent tint, no name), the default `start` side has an avatar (`icon`, a Lucide name) and `author` and `meta` above the bubble. `grouped` continues the message above by the same author with no avatar or name. Draw the text into `body`, a status under it into `foot`, chips into `head`, and icon buttons (with tooltips) into `actions`, which show on hover or focus. `quote(text, onClick)` puts a one-line quote of what the message answers above the bubble. `system(text)` is a centred muted line; `tone: 'warning'` adds a warning icon and colour. `divider(text)` is a rule with text in the middle. `fold({ summary, more })` is a centred row whose button opens `body`, a chat of its own. Like `ui.thread` it does not update itself: empty it and redraw.

`look: 'flat'` is for a talk of more than two, where left and right no longer say who: every message runs across the whole width on the start side with a face, a name and a time, the reader's own too (`author: 'You'`), and its actions lie over its top edge. Give the list no side padding: the messages bring their own, so the hover reaches both edges. `face: { text, color }` draws the author's initials as the avatar in either look, and `role` is small beside the name; leave it out where the name says it already. A message's own `fold({ summary })` is one small line under it for the work behind it.

`reactions([{ emoji, count, mine, label, onClick }])` is a row under the message, in either look: `mine` outlines the reader's own, `label` is its tooltip, and one without `onClick` is only shown. `replies({ count, face, onClick })` is the message's last line, such as "2 replies", which opens its thread. Each call replaces what was there; `[]` and `null` take it away. Emoji are for reactions only: buttons stay icons.

### ui.linkCard

```ts
ui.linkCard(el, { icon: 'list-todo', title: 'APP-12 Show the packing list', meta: 'Working', onClick: openTicket });
ui.linkCard(el, { icon: 'file-text', title: 'Packing lists.md', tooltip: 'Designs/Packing lists.md', onClick: openDoc });
```

One line in a box that opens the ticket or document a message names. `meta` is a muted word or two at the end, such as where it stands; `tooltip` is for what the line does not show, such as the whole path. A title too long for the line is cut and its hover shows it whole; `wrap: true` lets it take the lines it needs. `lead` is bold before the title, such as a ticket's id. For a list of things use `ui.listRow` in a `ui.listGroup`.

### ui.pictureChoice

```ts
const pick = ui.pictureChoice(el, {
  label: 'Which layout?',
  options: [
    { label: 'One list', draw: (at) => at.createEl('img', { attr: { src: oneList, alt: '' } }) },
    { label: 'A card per person', description: 'Wraps when narrow', draw: (at) => at.createEl('img', { attr: { src: cards, alt: '' } }) },
  ],
  onPick: (i) => answer(i),
  onEnlarge: (i) => showLarge(i),
});
pick.setDisabled(true); // while the answer is on its way
```

A choice between drawings, side by side while there is room and one under another when narrow. A press picks at once. The picture itself is never pressed, so a drawn mockup in it does not react. `onEnlarge` adds a button on each picture that shows it at full size, such as in `ui.dialog`. For options in words use `ui.choiceList`.

### ui.clip

```ts
const text = el.createDiv();
ui.threadText(text, longAnswer);
const cut = ui.clip(text, { lines: 12, onToggle: (open) => remember(open) });
cut.setOpen(true);
```

Cuts an element to its first lines, with "Show all" under it. It is measured as it is drawn, as it grows and as the pane changes width, so what fits has no button. Call it after the element is in the page. `open` starts it open, for a redraw. Drawing many at once, give each `later: true` and call `ui.clipNow()` after: they are measured in one pass, and the page is laid out once instead of once for each. One nobody measures is measured by the next frame.

### ui.floatingButton

```ts
const orb = ui.floatingButton(this.app.workspace.rootSplit.containerEl, {
  state: { working: true, questions: 1 }, size: data.size, onResize: (size) => save({ size }), onToggle: (open) => draw(open),
  at: data.at, onMove: (at) => save({ at }),
});
orb.panel.title({ text: 'Compare the price table', tone: 'danger', statusLabel: 'Needs an answer', label: 'Switch conversation', onClick: switchTo });
ui.button(orb.panel.actions, { variant: 'icon', icon: 'plus', label: 'New conversation', onClick: start });
const talk = ui.chat(orb.panel.body);
ui.composer(orb.panel.foot, { layout: 'card', submitIcon: 'arrow-up', placeholder: 'Message Claude…', onSubmit: send });
const peek = orb.peek({ title: 'Compare the price table', tone: 'danger', statusLabel: 'Needs an answer', text: 'Which one is right?', onClick: () => orb.setOpen(true) });
ui.button(peek.picks, { text: 'The plan', onClick: () => answer('plan') });
```

A small tab on the bottom edge of `parent`, showing only a chevron, with the panel it opens above it and the peek above the tab. `setState` says what is going on; the tab shows the first that applies: `questions` (red tab, the chevron hopping), `error` (red chevron, one shake), `reply` (a green double chevron, one hop), `working` (the chevron rising, again and again). `unsent` only shows in the tooltip, which names every state. Nothing moves under reduced motion. The tab opens and closes the panel, and Escape closes it (`onToggle`, `setOpen`), also from outside it unless a field, dialog or menu takes that Escape; open, the tab is a down chevron. `at` is where the tab stands along the edge, 0 to 100, 50 (the middle) by default: the Left and Right keys move it and `onMove` gives the place to keep. `setAt(at)` moves it for a drag of your own and `at()` reads it; near the middle it snaps there. `setShown(false)` takes the tab off a page that has no use for it. The panel and the peek sit centred above the tab, held inside the parent. `corner`, `icon` and `setCorner` are kept for older callers and do nothing. The panel has a `title` (a button when it has `onClick`), `titleActions` for icon buttons that belong to what it names, right after it, `actions` for icon buttons at the far end, a `body` that scrolls and a `foot`. While the focus is in it the whole panel has the focus ring, its top line is filled and its name bright. It is dragged by its top line (not by `titleActions` or `actions`) and stays inside the parent; Escape gives a drag up, and closing it or a double click on the line puts it back above the tab. That place is not kept. It is resized by any side or corner, and only what is pulled moves; the top start corner is also a button for the arrow keys, and a double click on any side or corner gives the default size back above the tab. Keep what `onResize` gives and pass it back as `size`. In a parent 480px wide or less it fills the width and height and is neither dragged nor resized, and it is never taller than the parent. A chat's message actions in it sit over the bubble's corner. `peek()` shows one short message above the tab, three lines at most, with `picks` for answers; `close()` it yourself (it does not time out). `.hel-floating-picks` also lays out answer buttons inside a chat bubble. `destroy()` removes it all.

### ui.floatingBox

```ts
const box = ui.floatingBox(this.app.workspace.rootSplit.containerEl, {
  title: 'Add a ticket', icon: 'ticket-plus', size: data.size, onResize: (size) => save({ size }),
  onEscape: () => (text ? 'minimize' : 'close'), onClose: () => forget(),
});
ui.composer(box.body, { layout: 'card', submitIcon: 'arrow-up', placeholder: 'Describe the work', onSubmit: add });
box.tabLabel('Export dialog: remember the last folder');
```

A box that floats over `parent` without dimming or blocking the page, for something the user writes while looking at it. Use `ui.dialog` when they must answer before going on, `ui.drawer` for one thing from the page. It opens in the middle, as tall as what is in `body`, and never leaves the parent: one that grows past the bottom rises. It is dragged by its top line (a double click puts it back in the middle; Escape gives a drag up) and resized by any side or corner, moving only what is pulled (the top start corner is also a button for the arrow keys); keep what `onResize` gives and pass it back as `size`. A double click on a side or corner gives `null`: in the middle, as tall as its content again. In a parent 480px wide or less it fills it and is neither dragged nor resized.

Its minus puts it away as a tab with `icon` on the bottom edge, which shows only then; `tabLabel` is that tab's tooltip. A `ui.floatingButton` on the same parent has it at its right side (left at the end of the edge) as it moves, shows or hides; with none it stands in the middle. The tab, or `restore()`, brings the box back in the same place with everything in it as it was. The X, or `close()`, removes both; draw a new box for the next one. Escape with the focus in it minimizes it, or closes it when `onEscape` says so; a click beside it, or Escape there, does nothing. The focus goes back to where the user was. Of two floating parts the one last used lies on top, and a box opened from a dialog lies over that dialog. `onMinimize`, `onRestore` and `onClose` tell what happened, whoever asked, and `onTabMove` that the tab went along with the floating button's. `moveTo(parent)` puts it over another parent.

### ui.omnibox

```ts
const bar = ui.omnibox(headerEl, {
  icon: 'file-text',
  prefixScopes: { '>': { id: 'commands', label: 'Commands' } },
  onQuery: (q, scope) => bar.setResults([
    { title: 'Notes', rows: [{ title: 'Roadmap', icon: 'file-text', meta: 'Projects', sub: 'Plan the road trip', subMatches: [[9, 13]] }] },
    { title: 'Commands', rows: [{ title: 'Split right', icon: 'terminal', hotkey: '⌘ \\' }] },
    { rows: [{ title: `Search notes for “${q}”`, icon: 'search' }] },
  ]),
  noResults: (q) => ({ message: `No command matches “${q}”`, action: `Search everything for “${q}”` }),
  onChoose: (row, evt) => open(row, evt),
});
bar.locationEl.setText('Roadmap');
bar.open({ scope: { id: 'notes', label: 'Notes' } });
```

A browser address bar. At rest it shows `icon` and whatever you draw into `locationEl`, on one line; a click (or `open()`) turns it into a text box with the search icon, the text selected, and a `ui.chip` for the scope. Each change of text or scope calls `onQuery`: answer with `setResults(groups)`, which draws each group with a title (a group with no title draws only its rows, for closing rows such as "Search … for") and hides the list when there are no rows. Arrow keys move through every group as one list, Enter (or a click) closes the box and calls `onChoose` with the row and the event (check its modifier keys for a new tab), Escape closes it and shows the location again, and Backspace in an empty box removes the chip. A scope's `placeholder` is the hint and the box's accessible name while its chip is on. With `noResults(query, scope)`, a scoped search that finds nothing shows its `message` and an active row with its `action`: picking it drops the chip, keeps the text and calls `onQuery` again, without closing the box (return `null` to hide the list, as without it). Answer `setResults` once every source has answered, or the line shows while one is still searching. A `prefixScopes` key typed first gives that scope. The list spans the bar, or `listAnchor()` when given. A row with `action: { icon, label, run }` has an icon button at its right (`label` is its tooltip), shown on the active row only, its room kept on the others; Shift+Delete runs it for the active row. The box stays open and asks again once `run` settles. A row with `sub` has a second line under the title, faint and cut with an ellipsis, for the text that matched: `subMatches` are the `[start, end)` pairs of it to mark, as `prepareSimpleSearch` gives them, and the row's tooltip shows the whole line. Put a bookmark star beside it as a `ui.button` with class `hel-omnibox-star`, `is-active` when bookmarked.

### ui.confirm, ui.prompt, ui.choose, ui.form

Each takes the app first and returns a promise. A cancel (Cancel button, Escape, click on the backdrop) resolves to `false` for `confirm` and `null` for the others.

```ts
const ok = await ui.confirm(app, { title: 'Discard changes', message: 'Discard the changes to this note?', action: 'Discard', danger: true });
const name = await ui.prompt(app, { title: 'Rename note', label: 'Name', value: note.name, action: 'Rename', validate: (v) => (v.trim() ? null : 'Enter a name.') });
const pick = await ui.choose(app, { title: 'Pick a template', options: [{ value: 'blank', text: 'Blank', detail: 'An empty note', icon: 'file' }] });
const v = await ui.form(app, { title: 'Add a vault', action: 'Add vault', fields: [{ id: 'path', kind: 'text', label: 'Path' }, { id: 'sync', kind: 'checkbox', label: 'Sync it' }] });
```

To run the work inside the modal, pass `onConfirm` (confirm) or `onSubmit` (form, which gets the values). The modal stays open while it runs: the action button shows busy, the other buttons are disabled, and every way of closing it (Cancel, Escape, the backdrop, the close button) does nothing until the work settles. So an `onConfirm` that never settles keeps the modal open for good; give network calls a timeout. When it returns, the modal closes and resolves as usual (`true`, or the values). When it throws, its message is shown above the buttons, the buttons work again, and the modal stays open for a retry or a cancel. A form's `message` is a paragraph above its fields.

```ts
await ui.confirm(app, { title: 'Remove account', message: 'Remove the AWS account?', action: 'Remove', danger: true, onConfirm: () => api.remove(id) });
await ui.form(app, { title: 'Repair access', action: 'Repair', message: 'Asks AWS for the missing permissions.', fields, onSubmit: (v) => api.repair(v) });
```

A `choose` option can have a `detail` line and an `icon`. In `confirm`, `prompt` and `form`, Cancel's button is `data-action="cancel"` and the action button `data-action="action"`, for tests.

Form fields (`Field`) are `text` (with `placeholder`, `secret`), `checkbox` (with an optional `detail` line), `select`, `choice` (one of a list of rows) and `multi` (a check list: any number of `options`, each with an optional `detail` and `disabled`). Each field's row carries its `id` as `data-field`, for tests. The form resolves to an object keyed by field `id` (`FieldValues`): strings, booleans, and a string array for a `multi` field.

### ui.dialog

```ts
const account = await ui.dialog<Account>(app, {
  title: 'Connect account', width: 'wide',
  render: (body, ctx) => { drawFields(body); return () => stopPolling(); },  // the cleanup runs when it closes
  actions: [{ text: 'Connect', variant: 'primary', onClick: async (ctx) => ctx.close(await api.connect(read())) }],
});
```

A modal with a body you draw. `icon` puts an icon before the title. `render` gets the body and a context; `actions` are the buttons after Cancel (`cancel` sets Cancel's text, `false` leaves it out). An action's `id` becomes its button's `data-action` (Cancel's is `cancel`), for tests. `focus` names the button that has focus when it opens (`'cancel'` or an action's `id`), for a prompt where Enter alone must not run the main action. An action closes the dialog by calling `ctx.close(value)`; the dialog resolves to that value, or `null` on a cancel (Cancel, Escape, the backdrop). An action that returns a promise keeps the dialog busy until it settles; one that throws shows its message above the buttons and leaves the dialog open. While busy, every way of closing it (Cancel, Escape, the backdrop, the close button) does nothing, so an action that never settles keeps the dialog open; only `ctx.close` still closes it. `ctx.setBusy` and `ctx.setError` do the same by hand (`ctx.setBusy(true)` blocks closing the same way until `ctx.setBusy(false)`). `ctx.button(id)` returns a button's handle (`'cancel'` for Cancel), for a dialog with steps whose buttons change: `setText`, `setDisabled` (it stays disabled after the dialog is busy), or `el.hidden` to hide it. `width: 'wide'` gives a wider modal. `doc` opens the dialog in another document (a popout's, or the Settings window's); pass the owner document of the element the user clicked.

An action can also carry `icon` (a Lucide icon before its text), `iconOnly` (only the icon; `text` becomes its tooltip and accessible name) and `menu` (it goes into a `...` menu instead of the row). The row has two groups: at the start, `hel-modal-actions-start` (pushed left) holds the `...` button ("More actions", `data-action="more"`) and the icon-only actions; at the end come Cancel and the text actions, so the main action stays at the far right. A menu action's `icon` is its item's icon, and `variant: 'danger'` makes it a warning item, after a separator. It runs as a button does: the `...` button shows busy and the others are disabled, a throw shows in the error line, and `ctx.close` closes the dialog. It has no button, so `ctx.button(id)` returns `null` for it, and it cannot answer a `userAnswer` prompt. With no `menu` action there is no `...` button, and with no `menu` or icon-only action there is no start group.

```ts
actions: [
  { id: 'start-now', text: 'Start now', icon: 'play', iconOnly: true, onClick: start },
  { id: 'open-tab', text: 'Open in tab', icon: 'app-window', menu: true, onClick: openTab },
  { id: 'drop', text: 'Drop', icon: 'circle-x', variant: 'danger', menu: true, onClick: drop },
  { id: 'save', text: 'Save', variant: 'primary', onClick: save },
]  // [... ▶]                      [Cancel] [Save]
```

For a dialog opened from another dialog (a task opened from its initiative), `back: { label, onClick }` draws an icon-only Back button (`arrow-left`, class `hel-modal-back`) before the title, after `icon`. `label` is its tooltip and accessible name (`Back to HELENITE-449 Initiative workflow`). `onClick` gets the context: it closes the dialog with a value the caller can tell apart from a cancel (`ctx.close('back')`), and the caller then opens the dialog it came from. Leave `back` out when there is nothing to go back to: no arrow is drawn then. Escape, the backdrop and Cancel still cancel; they never go back.

For content with its properties beside it (an issue page), call `ctx.sidePanel()` in `render`: it adds two columns to the body and returns them as `{ main, side }`, the side one on the right behind a hairline. A narrow dialog stacks them, content first. Later calls return the same two. Use it with `width: 'wide'`.

```ts
ui.dialog(app, {
  title: 'Edit ticket', width: 'wide',
  render: (body, ctx) => {
    const { main, side } = ctx.sidePanel();
    ui.textInput(ui.field(main, { label: 'Title' }).control, { value: t.title });
    ui.keyValue(side, [{ key: 'Assignee', value: t.agent }]);
  },
});
```

### ui.splitButton

A button with an arrow joined to it: the button does the usual thing, the arrow opens a menu of the other ways of doing it. `label` is the arrow's tooltip.

```js
ui.splitButton(el, {
  text: 'Allow for this app',
  variant: 'primary',
  label: 'More ways to allow',
  onClick: () => allow(),
  items: [
    { title: 'Allow once', onClick: () => allowOnce() },
    { title: 'Always allow', onClick: () => allowAlways() },
  ],
});
```

In a `ui.dialog`, give an action `choices: [{ text, onClick }]` and `choicesLabel` for the same thing in the button row.

### ui.menu, ui.moreButton, ui.menuButton

```ts
ui.menu([{ title: 'Rename', icon: 'pencil', onClick: rename }, 'separator', { title: 'Delete', icon: 'trash-2', danger: true, onClick: del }], event);
ui.menu([{ title: 'Date', checked: true, onClick: byDate }, { title: 'Folder', checked: false, onClick: byFolder }], event, { doc: el.ownerDocument });
ui.moreButton(el, () => [{ title: 'Rename', onClick: rename }]);  // "..." icon button; the list is built each time it opens
ui.menuButton(el, { text: 'Add permission…', items: () => addable.map((c) => ({ title: c, onClick: () => add(c) })) });
```

`ui.menu` opens at a mouse event or an `{ x, y }` point, in the event's document (else the active one); `doc` names the document to draw in, for a popout or the Settings window. `onHide` runs when the menu closes, however it closes (before a chosen item's `onClick`). It returns a handle with the menu's `el` and `hide()`. An item can be `checked` (a check mark; `false` marks an option that is off) and have a `tooltip`. Both are host-only: a project app's bridge menu (`@helenite/ui-kit`) ignores them. `moreButton` and `menuButton` open their menu under the button, in the button's document. `menuButton` is a text button (`variant` as for `ui.button`).

### ui.notice

```ts
ui.notice('Imported 12 notes', { kind: 'success' });  // kind: info (default), success, error; timeoutMs optional
const n = ui.notice('2 items need review.', { timeoutMs: 0, action: { text: 'Review', onClick: openReview } });
n.setText('3 items need review.');
n.hide();
ui.notice('Created APP-12', { kind: 'success', icon: 'circle-check', timeoutMs: 0, render: (body) => {
  ui.linkCard(body, { icon: 'list-todo', lead: 'APP-12', title: 'Show the packing list', meta: 'Up next', wrap: true, onClick: openTicket });
} });
```

It returns a handle with `setText` and `hide`. `action` adds a button after the text; a click runs it and hides the notice. `onClick` runs when the notice itself is clicked (which also hides it).

- It shows for 5 seconds, an error for 10. `timeoutMs` sets another time; 0 keeps it until the user closes it or you hide it.
- While the pointer or the keyboard focus is on a notice, no notice in its stack times out. When it leaves, each starts its full time again.
- Every notice has a dismiss button at its end, which closes it without running `onClick` or an action.
- The text can be selected. A click that has just selected text does not close the notice or run `onClick`.
- `render(body, n)` draws rows, text and buttons under the text, which becomes the heading. Such a notice closes only with its dismiss button, `n.hide()` or its time: a click inside it does not close it. To change what it says, empty `body` and draw again. Use it for a receipt with something to open or undo, not for a form.
- Screen readers read it out (`role="status"`, an error `role="alert"`).

A plugin's `new Notice()` gets the same hold, dismiss button and selectable text, with no change.

### ui.paneHeader

```ts
ui.paneHeader(this.contentEl, [
  { icon: 'list-tree', label: 'Group by', id: 'group-by', onClick: (e) => ui.menu(groupItems(), e) },
  { icon: 'plus', label: 'New chat', onClick: newChat },
]);
```

The row of icon buttons at the top of a sidebar pane. It is Obsidian's `nav-header` with `nav-action-button`s, so a theme's look applies. It puts itself first in the element and returns the header. `label` is each button's accessible name; `id` becomes its `data-action`.

### ui.paneContext, ui.watchPane

```ts
const watch = ui.watchPane(this.contentEl, (pane) => this.render(pane));
this.register(() => watch.stop());
// in the view's onResize(): watch.refresh();
if (ui.paneContext(this.contentEl).compact) drawList();
```

Which pane a view is in, so it can draw the design that fits. A `Pane` is `{ region, side, compact, width }`: `region` is `main`, `sidebar`, `bottom` or `embed`; `side` is `left` or `right` in a side panel (null in a project app, which is not told); `compact` is true in a side panel and anywhere narrower than `compactBelow` (400px; `0` for side panels only). `watchPane` calls back, with the new pane and the previous one, only when `region`, `side` or `compact` changes; a hidden view keeps its last design. Its handle has `pane`, `refresh()` and `stop()`. Both read the element's surroundings only, so they work in `@helenite/ui-kit` too. Patterns for the two designs are in [panes.md](../dev/panes.md).

### ui.responsive, ui.watchFormat, ui.columnGrid

```ts
const view = ui.responsive(this.contentEl, {
  render: (el, format) => {
    if (format === 'narrow') for (const t of tasks) ui.listRow(el, { title: t.title, meta: t.due });
    else ui.table(el, { columns, rows: tasks });
  },
});
this.register(() => view.stop());
// when the data changes: view.redraw();
```

A layout that changes as its panel is resized. `render(el, format)` draws into an emptied `el` at the start and again each time the block's own width crosses into another format; what it returns is called before the next drawing and on `stop()`. The formats are `narrow` (below 480px), `medium` and `wide` (from 760px); `formats: { list: 0, board: 640 }` names your own, each with the narrowest width in px it is used from. The handle has `el`, `format`, `width`, `refresh()`, `redraw()` and `stop()`. A format widens only 16px past its line, so a scrollbar cannot flip it to and fro, and a hidden view keeps its last one. A redraw replaces what is in `el`: keep what was typed, opened or selected in your own state. Without `render` the block only says its format, in `data-format` and to `onChange`. The block takes its parent's width and never sizes itself from its content, so put it in something that has a width (a view, a card, a dialog), not in a shrink-to-fit one.

`watchFormat(el, (format, previous) => ..., { formats })` is the same watch on an element you already have; it returns `{ format, width, refresh(), stop() }`. It calls back on changes only: draw the first format yourself (`draw(watch.format)`).

`columnGrid(el, { min })` draws blocks side by side, as many to a row as fit (none narrower than `min`, 240px), and returns the element. CSS only, so nothing is redrawn: use it for cards.

Which one: [Responsive layouts](../dev/panes.md#responsive-layouts). For a design that depends on the pane rather than the width (a side panel), use `ui.watchPane`.

### ui.masterDetail

```ts
const md = ui.masterDetail(this.contentEl, { onBack: () => this.leaf.setViewState({ type: VIEW, state: { item: null } }) });
md.masterHeader.append('Tickets');
for (const t of tickets) ui.listRow(md.master, { title: t.title, active: t.id === open, onClick: () => go(t.id) });
md.detailHeader.append(title);            // after the Back button
drawTicket(md.detail, ticket);
md.setOpen(!!open);
this.register(() => md.stop());
```

A list and the item it opens. From `splitFrom` (600px) of the block's own width they sit side by side, the list `masterWidth` (280px) wide; narrower, the list fills the block and opening an item replaces it, with a Back button (`chevron-left`, label "Back") at the start of `detailHeader`. Back calls `onBack`: move back in the tab's or the browser's history (each opened item is a screen), or call `setOpen(false)`. `masterHeader` and `detailHeader` stay put above `master` and `detail`, which scroll on their own; a header with nothing shown in it is not drawn. The list's scroll is kept while an item covers it. The handle has `el`, `masterHeader`, `master`, `detailHeader`, `detail`, `back`, `single`, `open`, `setOpen(open)`, `refresh()` and `stop()`; `onLayout(single)` says when the layout changes. Give it a parent with a height (a view's content, a page that fills the window).

### ui.drawer

```ts
const d = ui.drawer({ label: person.name, page: this.contentEl, onClose: close });
d.head.createDiv({ text: person.name });          // the title first, then icon buttons
ui.button(d.head, { variant: 'icon', icon: 'arrow-up-right', label: 'Open the full page', onClick: openPage });
ui.button(d.head, { variant: 'icon', icon: 'x', label: 'Close', onClick: close });
drawPerson(d.body, person);
function close() { d.destroy(); link.focus(); }   // the caller closes it and gives the focus back
```

One thing from a page, in a panel at its right edge, while the page stays in view. From `besideFrom` (760px) of the pane's width it sits beside the page: the page gets `width` (400px) of room at its right, so nothing is covered, and stays usable. Narrower, it covers the whole pane, keeps Tab inside and makes the page behind it inert. It switches live as the pane is resized, keeping its content, scroll and focus; `beside` says which of the two it is now.

Options: `label` (its accessible name), `onClose`, `width`, `besideFrom`, `resizable`, `onResize` and `page`. The handle has `el`, `head`, `body`, `beside` and `destroy()`. `head` stays put above `body`, which scrolls. The first child of `head` is the title, on as many lines as it needs; icon buttons follow, the × last. An empty `head` is not drawn. When there is nothing to show, say so with `ui.emptyState` in `body`.

**Resizing** is off unless you pass `resizable: true`: a handle on the left edge ("Drag to resize") then changes the width by dragging, or with the Left and Right arrows when it has the focus, and a double-click returns to 400px. The width runs from 400px to the pane's width less 360px, and the page's room follows it. There is no handle while the drawer covers the page. To keep the width, store what `onResize(width)` gives when a change ends and pass it back as `width`; a kept width too big for the pane is shown smaller and comes back when the pane is wider. An older Helenite or `@helenite/ui-kit` ignores both options.

It takes the focus on opening. Escape in it calls `onClose`, unless something in it used the key; a click on the page does not close it. It never closes itself: call `destroy()`, which removes all it added, then give the focus back. To show another thing, empty `head` and `body` and fill them again, and set `el`'s `aria-label`, or open a new one: a second drawer on the same page replaces the first, without its `onClose`. Where each opened thing is a screen, report it to the tab's history as usual. It has no Back button.

**In a plugin** pass `page: this.contentEl`: the drawer then stays in that view, below its header. Without it a plugin's drawer would cover all of Helenite, so it throws. Destroy it when the view closes (`this.register(() => d.destroy())`). An older Helenite has no `ui.drawer`: check that it exists before calling it.

**In a project app** import `drawer` from `@helenite/ui-kit` and leave `page` out: its page is its frame, and the room is `padding-right` on `<html>`, so an app whose `html`, `body` and root are `height: 100%` keeps its layout. Its styles come with `ui-kit.css`. In a note the frame grows to show the whole drawer.

### ui.densityAction

```ts
ui.paneHeader(this.contentEl, [
  ui.densityAction(settings.density, (d) => { settings.density = d; save(); this.rebuildHeader(); this.render(); }),
]);
```

The pane-header button for lists that can show one line per row (`'compact'`) or two (`'detailed'`). It returns a `paneHeader` action (`data-action="density"`) whose icon and label name the mode a click switches to, and calls `onChange` with that mode. Keep the choice in the plugin's data, rebuild the header so the icon follows, and in `detailed` mode pass `ui.listRow` a `sub` line (details such as folder, model or worktree) instead of squeezing them into `meta`. Panes that list items should offer both.

### ui.action and ui.STANDARD_ACTIONS

A button with a fixed icon, label and variant for a common job. Use these instead of inventing your own.

```ts
ui.action(el, 'back', { onClick: goBack });
ui.action(cell, 'delete', { app, subject: 'Notes', onClick: remove }); // asks to confirm first
```

| Id | Look | Use it for |
| --- | --- | --- |
| `back` | Icon: chevron left | Leaving a sub-page |
| `close` | Icon: x | Closing a panel |
| `reset` | Link: Reset | Putting a setting back to how it started |
| `useDefault` | Link: Use Default | Dropping an override so the default applies |
| `editInSettings` | Icon: arrow-up-right | Sending the user to where a setting is changed in Settings |
| `configure` | Icon: settings | Opening a thing's options |
| `turnOff` | Icon: power | Disabling a thing without deleting it |
| `delete` | Danger: Delete | Removing a thing for good |
| `open` | Button: Open | Opening a thing elsewhere |
| `remove` | Danger: Remove | Taking a thing out of a list or off an account, when it is not destroyed |
| `add` | Primary: Add | Adding a new item |
| `moveUp` | Icon: arrow up | Moving an item up in an ordered list |
| `moveDown` | Icon: arrow down | Moving an item down |
| `reconnect` | Primary: Reconnect | Signing a connection in again |
| `copy` | Icon: copy | Copying a snippet or value to the clipboard (in a project app, call `copyText(text)` from its `onClick`) |

`delete` and `remove` need `app` and `subject`, and always confirm with a danger modal: "Delete X? This cannot be undone." or "Remove X?". Only your `onClick` runs on a yes. Change the copy with `title`, `message` and `confirmText` (the modal's action button), for example a delete that moves to the trash: `{ title: 'Move Ideas.md to the trash', message: 'Move Ideas.md to the trash?', confirmText: 'Move to trash' }`.

`variant: 'icon'` draws any action as an icon button, with its label as the accessible name (a Reset beside a hotkey).

`text` sets the visible words when they differ from the label, which stays the accessible name and tooltip. A setting that overrides its Default shows `useDefault` as its icon and the default value, placed before the control so the control never moves: `ui.action(el, 'useDefault', { label: 'Use default (16)', text: '16', onClick })`, then `el.prepend(...)`. The theme cuts a long value and shows only the icon on a narrow row.

### ui.settings

```ts
const rows = ui.settings.section(containerEl, 'Items');          // heading + container; put rows in the container
ui.settings.section(containerEl, 'Secrets', { desc: 'Stored in the system keychain.' });  // a heading with a description
new ui.settings.row(rows).setName('Name').addText((t) => t.setValue(v));  // Obsidian's Setting
ui.settings.summaryRow(rows, { name: 'Sync', desc: 'On', onClick: openSync, chevron: true });
ui.settings.summaryRow(rows, { name: 'GitHub', desc: 'Code and issues', icon: 'github', onClick: connect });  // an icon before the name
ui.settings.subpageRow(app, rows, { name: 'Items', desc: '3 items', title: 'Items', render: (page) => fill(page) });
```

`subpageRow` opens a drill-in page with a Back button and fills it with `render` each time it opens. `openSubpage(app, title, render)` does the same without a row.

```ts
const c = ui.settings.card(containerEl, { name: 'Claude Code', desc: 'claude', icon: 'terminal', status: { text: 'Installed', tone: 'success' } });
c.head.addDropdown((d) => d.addOption('a', 'A'));   // the head is a Setting
c.setStatus({ text: 'Not found on this computer', tone: 'warning' });
ui.settings.vaultScope(c.body, {
  value: policy, vaults: [{ id: 'work', name: 'Work' }, { id: 'old', name: 'Archive', disabled: 'Closed vault' }],
  confirmAll: () => ui.confirm(app, { title: 'Allow all projects', message: 'Let every project use it?', action: 'Allow all' }),
  onChange: (v) => save(v),   // 'all' | 'none' | { only: ids } | { except: ids }
});
```

`card` is a bordered card for a settings tab: its `head` is a `Setting` with the icon, name, description and an optional status line (`setStatus(null)` removes it), and `body` is for more rows.

`vaultScope` is the row that says which projects may use something (the API keeps the older word, vault): a dropdown of All projects, Only these projects, All projects except and No projects, and for a list, a check list of the projects under it ("No projects yet." when there are none). The row's name is "Projects" unless you pass `name`, and its description says whether projects added later are included. `kinds` picks and orders the choices; add `'all-off'` to offer "All projects, off until turned on" (every project may use it, but it is off until a project turns it on). The labels are fixed, so every page says the same thing. A new list starts from the projects allowed today; from `'all-off'`, "Only these projects" starts from the ones marked `on: true` (where it is on today), so projects where it is only off by default stay out. "Only these projects" with nothing to list shows an empty list and calls `onChange` only once a project is ticked. `confirmAll` is asked before All projects, and a no puts the dropdown back. A project's `disabled` is the reason it cannot be changed, shown under its name. `inline: true` draws the dropdown and the list straight into the element you pass (a table cell, or a card's `head.controlEl`) instead of in a settings row of its own; the handle's `row` is then `null`. `disabled` (and `setDisabled`) shows the scope without letting it change, for something that is always allowed. `setValue` shows a value without calling `onChange`; a value whose kind is not in `kinds` is ignored.

```ts
const row = new ui.settings.row(rows).setName('Links open in').addDropdown((d) => d.addOptions(places).setValue(data.linksOpen).onChange(save));
ui.settings.saves(row, plugin, 'linksOpen', 'helenite');
ui.settings.saves(heading, plugin, 'hidden', [], { text: (v) => `${v.length} hidden` });   // a value the row does not say itself
```

`saves` says which key of the plugin's saved data a row edits; call it once the row has its control. The manifest's `helenite.settings` decides the rest: an `overridable` key gets the folder icon of `onlyHere` while a project is open, and a `global` or `vault` one does not. The plugin keeps saving with `saveData`, and Helenite writes each key to the file it belongs in. `initial` is the value the plugin uses while nothing is saved. The value for all projects is written as the row shows it: On or Off, the option's text in the row's dropdown, else the value; `text` says it for anything else, such as a list. When several rows edit one saved value, put it on their heading. Returns the row.

```ts
const row = new ui.settings.row(rows).setName('Search engine').setDesc('For words that are not an address.');
row.addDropdown((d) => d.addOptions(engines).setValue(value));
const here = ui.settings.onlyHere(row, {
  project: 'Garden', on: isSetHere, all: 'DuckDuckGo',   // all: the value for all projects, as the row would show it
  onChange: async (on) => { await (on ? setHere(value) : removeHere()); redraw(); },
});
here.update({ on: false, all: 'Kagi' });   // or change it in place
```

`onlyHere` is the icon alone, for a setting your plugin does not keep with `saveData`: one that is for all projects but that one project may change. It puts a folder icon before the row's control: pressed, the row is set only for this project ("Only in Garden. All projects: DuckDuckGo" is added under the description, which stays), pressed again it goes back to the value for all projects. The icon shows while the row is hovered or the icon has focus, and always when the row is set only here or is narrow. The icon is busy while the promise `onChange` returns runs. Never draw a switch between two copies of a settings page.

## Page spacing

```ts
const page = this.contentEl.createDiv({ cls: 'hel-page' }); // or this.contentEl.addClass('hel-page')
ui.card(page, { title: 'Reading list' });
ui.emptyState(page, 'Nothing here yet.');
```

A view's content has no padding of its own. `hel-page` pads it and keeps cards, disclosure cards, centered empty and error states, stat tiles and media grids from touching what is around them, in the page and in its `ui.settings.section`s. A view that is a board uses `hel-board-page` instead (see `ui.board`).

## Project apps

Project apps (the sandboxed micro-apps that live in the project) get the same parts from the package `@helenite/ui-kit`, not from `helenite`:

```ts
import { button, segmented, table, emptyState, badge, statusDot, field, textInput, toggle, dropdown, tabs, callout, card, disclosure, listRow, mediaCard, cardGrid, picker, setBridge, confirm, prompt, choose, form, menu, notice } from '@helenite/ui-kit';
```

The parts that draw into the page (button, segmented, table, the states, badge, statusDot, statusText, countBadge, chip, avatar, swatch, qrCode, pickerGrid, field and the input parts, tabs, toolbar, callout, card, disclosure, checkList, choiceList, listRow, listGroup, linkCard, pictureChoice, clip, composer, keyValue, codeBlock, diff, meter, board, barChart, pie, artwork, mediaGrid, mediaCard, figures, rating, statTiles, sectionHeading, monthGrid) are the same functions as in `helenite`: they take the element and the same options as above, and work directly inside the app's frame. Every app frame loads the design-system stylesheet, which carries the button variants (primary, danger, icon) itself, so the parts look the same as in plugins without any CSS from the app. It also carries a copy of Obsidian's switch and input looks for the form controls, since a frame has no Obsidian stylesheet (the frame's base stylesheet styles `select`, so a dropdown keeps a plain select look there). Importing `@helenite/ui-kit` installs an icon renderer that takes any Lucide name and draws it as inline SVG. The standard action icons, `more-horizontal`, `chevron-right` and a few more (`check`, `plus`, `search`, `chevron-down`, and `align-justify` and `rows-2` for `densityAction`) are inside the kit and draw at once; the rest are asked of the host over the bridge (call `setBridge`) and draw when it answers, so an app does not bundle the icon set. A name the host does not know is only set as `data-icon` on the icon element. ui-kit's own parts (cardGrid, posterRow, picker and calendarStrip) also need `@helenite/ui-kit/ui-kit.css` in the app's `view.css`. Prefer `mediaGrid` and `mediaCard` for posters. For content a host modal cannot show (a table with its own buttons), `frameDialog({ label, onClose })` draws a large dialog in the frame: lift the frame with `api.ui.overlay(true)` while it is open.

An app that inherits the theme (the default) gets the host's resolved theme variables on its frame's `body`, so they match the host exactly, and the theme's and snippets' CSS restyle the parts (see [STYLING.md](./STYLING.md)). The frame's page background always stays transparent, whatever a theme or snippet paints on `html` or `body`; to paint a background, style an element inside the app.

Overlays take the same options as the plugin versions, minus `app`, and are drawn by the host through the capability bridge: the app sends a declarative spec, and the host draws it with `ui.dialog` or `ui.menu` over the whole window (a frame cannot draw outside itself) and sends back the answer. Connect the bridge first, with the `api` your app's default export receives. Without it, every overlay and `notice` throws:

```ts
export default (root, api) => {
  setBridge(api);
  // ...
};

const ok = await confirm({ title: 'Discard changes', message: 'Discard the changes to this note?', action: 'Discard', danger: true });
const name = await prompt({ title: 'Rename note', label: 'Name', value: note.name, action: 'Rename' });
const pick = await choose({ title: 'Pick a template', options: [{ value: 'blank', text: 'Blank' }] });
const v = await form({ title: 'Add a vault', action: 'Add vault', fields: [{ id: 'path', kind: 'text', label: 'Path' }] });
await menu([{ title: 'Rename', onClick: rename }], { x: e.clientX, y: e.clientY });
notice('Imported 12 notes');
```

The standard actions, the menu buttons and the pane header come from the kit too: `action(el, id, o)`, `moreButton(el, items, label?)`, `menuButton(el, { text, items })`, `paneHeader(contentEl, actions)` and `densityAction(density, onChange)`. They take the plugin versions' options without `app`; `delete` and `remove` still need a `subject` and ask through the bridge's `confirm`, and the menu buttons open a bridge menu under the button. `paneHeader`, `densityAction` and `STANDARD_ACTIONS` are the same functions and table as in `helenite`. Two families stay plugin-only: `ui.dialog` (a frame cannot draw its own content in a host modal; `confirm`, `prompt`, `choose`, `form` and `modal` cover what a spec can say) and `ui.settings.*` (built on Obsidian's `Setting` in the Settings window, which a frame has no part of).

Differences from the plugin versions: `prompt` has no `validate`, because a callback cannot cross the bridge. `choose` shows a list with a "Select" action, and no option icons. `menu` takes a point inside the frame. A `listRow`'s `menu` opens through the bridge as well, so it needs `setBridge` too.

An app's modal is never mistaken for one of Helenite's own prompts: the host puts the app's icon before the title and a "From <app name> · <app id>" line above the body, and the app has no way to style or place the modal (only `width: 'wide'`). A form field with `secret` is refused, since secrets are typed only into the host's own secret prompt (`promptSecret`). The host checks each spec (a title up to 120 characters, up to 20 body blocks, 20 fields and 3 actions besides Cancel, and up to 200 menu items) and rejects a bad one with `invalid-spec` (`secret-field` for a secret). An app has one modal open at a time (a second rejects with `modal-open`, and more than 5 in 10 seconds with `modal-rate`), its menus open over its own frame, and an open modal or menu closes, resolving as a cancel, when the view closes. `notice` honours `kind` and `timeoutMs`.

An app that draws its own modal instead, by lifting its frame over the whole window with `api.ui.overlay(true)`, is labelled too: the host draws a "From <app name> · <app id>" strip across the top of the window, above the frame and out of the app's reach, until the frame is put back. Prefer the overlays above, which look like the rest of Helenite.

### theme: isolate

By default an app inherits the user's theme and snippets (`theme: inherit`). To opt out, set it in `app.md`:

```yaml
theme: isolate
```

An isolated app still gets the theme's variables and the design-system stylesheet, but not the theme's or snippets' own CSS. Any value other than `inherit` or `isolate` is a manifest error.

## Which modal, which action

| You want to | Use |
| --- | --- |
| Ask yes or no | `ui.confirm` (`danger: true` when it destroys something) |
| Get one line of text | `ui.prompt` |
| Pick one of several named options | `ui.choose` (inline, without a modal: `ui.choiceList`) |
| Collect several values at once | `ui.form` |
| Show your own content, or several actions | `ui.dialog` |
| Tell the user something happened | `ui.notice`, not a modal |

Prefer a standard action (`ui.action`) to a hand-made button whenever one of the fourteen fits.

## Copy rules

- A modal's title is a verb phrase: "Rename note", "Add a project", "Discard changes". Not "Confirm" or "Are you sure?".
- The action button repeats the verb: Rename, Add project, Discard. Never "OK".
- Escape and a click on the backdrop mean cancel.
- Deleting always asks first, and the modal says it cannot be undone. Removing asks first too, without saying that.
- Use sentence case. Name the thing ("Delete Notes", not "Delete").
