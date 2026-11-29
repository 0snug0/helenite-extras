# The design system

Helenite's UI is built from a set of parts: buttons, tables, form controls, modals, settings rows and so on. Plugins get them from the `helenite` module, vault apps from `@helenite/ui-kit`. Use them instead of your own markup: they look right in every theme, carry Obsidian's own classes so theme styles still apply, and handle focus, keyboard and screen readers.

```ts
import { ui } from 'helenite';

ui.button(el, { text: 'Save', variant: 'primary', onClick: save });
```

Every part is `name(parent, options)` and returns a handle (modals take `app` first and return a promise). The full reference, with every option and handle method, is [docs/design-system/README.md](../design-system/README.md). Every class and `--hel-*` variable is in [STYLING.md](../design-system/STYLING.md).

## See them live

Open Settings, **Design system** in Home. It draws every part, live in the current theme, next to the code that drew it. It is the quickest way to pick a part, and to check a theme ([themes.md](./themes.md)).

## Which part for what

| You want to | Use |
| --- | --- |
| A button | `ui.button`; for a common job (back, close, reset, configure, delete, remove, add, open...) `ui.action`, which fixes the icon, label and look |
| One choice from a few | `ui.segmented` (or `ui.tabs` when each choice shows its own panel) |
| One choice from many | `ui.dropdown`; rows with details, picked inline: `ui.choiceList` |
| One icon or colour from a grid | `ui.pickerGrid` |
| Several on/off choices | `ui.checkList` |
| A labelled input | `ui.field` with `ui.textInput`, `ui.toggle`, `ui.dropdown` or `ui.slider` in its `control`; `fill: true` for a full-width one |
| A list of records | `ui.table`, with `ui.action` buttons in its `actions` column |
| Rows in a sidebar pane | `ui.listRow` in a `ui.listGroup`, with `ui.paneHeader` above |
| A different design in a side panel or a narrow pane | `ui.watchPane` (or `ui.paneContext` to ask once); the patterns are in [panes.md](./panes.md) |
| Nothing to show, loading, failed | `ui.emptyState`, `ui.loadingState`, `ui.errorState` |
| A status | `ui.badge`, `ui.statusDot`, `ui.statusText`, `ui.countBadge` |
| Who someone is: a person or an agent, as initials in a circle | `ui.avatar` |
| What a CSS value looks like: a colour, radius, shadow, length or font | `ui.swatch` |
| How full something is (context, a quota, a budget), on one line, stacked or as a bare bar | `ui.meter` |
| Amounts compared across days, weeks or other buckets | `ui.barChart` |
| Things with a poster or cover (films, books) | `ui.mediaCard` in a `ui.mediaGrid`; the picture alone: `ui.artwork` |
| Small figures with icons, a star rating, headline numbers | `ui.figures`, `ui.rating`, `ui.statTiles` |
| A page or section title with buttons | `ui.sectionHeading` |
| Things on the days of a month | `ui.monthGrid` |
| Cards moved between columns (a kanban board) | `ui.board` |
| A banner or inline message | `ui.callout` |
| A small panel at a button or a caret, without blocking the page | `ui.popover` |
| Comments and replies, with event lines between them | `ui.thread`, a `ui.card` per comment; `ui.threadText` for its text |
| A boxed group | `ui.card` (`ui.settings.card` on a settings page) |
| A box whose head opens it (an accordion step, extra details) | `ui.disclosure` |
| Ask yes or no | `ui.confirm` (`danger: true` when it destroys something) |
| Ask for one line of text | `ui.prompt` |
| Pick one of several named options | `ui.choose` |
| Collect several values | `ui.form` |
| Your own modal content | `ui.dialog` |
| Tell the user something happened | `ui.notice`, not a modal |
| A context menu | `ui.menu`, `ui.moreButton`, `ui.menuButton` |
| A settings page | `ui.settings.section`, `summaryRow`, `subpageRow`, `card`, `vaultScope`, `scopeBar` |

## Copy

- A modal's title is a verb phrase ("Rename note", "Add a vault"), and its action button repeats the verb ("Rename", "Add vault"). Never "OK".
- Escape and a click on the backdrop cancel.
- Deleting always asks first and says it cannot be undone; `ui.action(el, 'delete', { app, subject, onClick })` does that for you.
- Sentence case, and name the thing ("Delete Notes", not "Delete").

## In vault apps

`@helenite/ui-kit` re-exports the parts that draw into the page with the same signatures, and adds overlays (`confirm`, `prompt`, `choose`, `form`, `menu`, `notice`) drawn by the host through the app's `api`. Not all of those work yet; see [vault-apps.md](./vault-apps.md#the-ui-kit).
