# The design system

Helenite's UI is built from a set of parts: buttons, tables, form controls, modals, settings rows and so on. Plugins get them from the `helenite` module, project apps from `@helenite/ui-kit`. Use them instead of your own markup: they look right in every theme, carry Obsidian's own classes so theme styles still apply, and handle focus, keyboard and screen readers.

```ts
import { ui } from 'helenite';

ui.button(el, { text: 'Save', variant: 'primary', onClick: save });
```

A DataviewJS view (`dv.view`) in a Helenite project gets them the same way, with `const { ui } = require("helenite");`. Obsidian has no such module.

Every part is `name(parent, options)` and returns a handle (modals take `app` first and return a promise). The full reference, with every option and handle method, is [docs/design-system/README.md](../design-system/README.md). Every class and `--hel-*` variable is in [STYLING.md](../design-system/STYLING.md).

## See them live

Open Settings, **Design system**. It draws every part, live in the current theme, next to the code that drew it. It is the quickest way to pick a part, and to check a theme ([themes.md](./themes.md)).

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
| A layout that changes as its panel is resized (a list when narrow, a table when wide) | `ui.responsive` (or `ui.watchFormat` on your own element); [Responsive layouts](./panes.md#responsive-layouts) |
| Cards side by side that re-wrap as the pane narrows | `ui.columnGrid` |
| A list and the item it opens, one pane with Back when narrow | `ui.masterDetail` |
| One thing from a page, shown beside it while the page stays usable | `ui.drawer` |
| A small tab on the bottom edge that opens a panel, with a peek above it | `ui.floatingButton` |
| Something the user writes while looking at the page: a box to move aside and minimize | `ui.floatingBox` |
| A different design in a side panel or a narrow pane | `ui.watchPane` (or `ui.paneContext` to ask once); the patterns are in [panes.md](./panes.md) |
| Nothing to show, loading, failed | `ui.emptyState`, `ui.loadingState`, `ui.errorState` |
| A status | `ui.badge`, `ui.statusDot`, `ui.statusText`, `ui.countBadge` |
| Who someone is: a person or an agent, as initials in a circle | `ui.avatar` |
| What a CSS value looks like: a colour, radius, shadow, length or font | `ui.swatch` |
| An address to open on a phone | `ui.qrCode`, beside the address as text |
| How full something is (context, a quota, a budget), on one line, stacked, as a bare bar or as a small ring | `ui.meter` |
| Amounts compared across days, weeks or other buckets | `ui.barChart` |
| A small share-out of one total between a few things | `ui.pie` |
| What a change added to a text and removed from it, line by line | `ui.diff` |
| Things with a poster or cover (films, books) | `ui.mediaCard` in a `ui.mediaGrid`; the picture alone: `ui.artwork` |
| Small figures with icons, a star rating, headline numbers | `ui.figures`, `ui.rating`, `ui.statTiles` |
| A page or section title with buttons | `ui.sectionHeading` |
| Things on the days of a month | `ui.monthGrid` |
| Cards moved between columns (a kanban board) | `ui.board` |
| A banner or inline message | `ui.callout` |
| A small panel at a button or a caret, without blocking the page | `ui.popover` |
| More of a card or tile than fits, on a rest of the pointer, over its neighbours | `ui.peek` |
| A table of contents beside a long page, or ticks beside a narrow one; a sidebar of pages in groups that fold | `ui.toc` (`group: true` for a group row) |
| Where a page sits among its parents, on one line | `ui.breadcrumbs` |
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
| Which projects a page shows, when it holds more than one | `ui.projectFilter` (`readOnly: true` when it always covers all) |
| A settings page | `ui.settings.section`, `summaryRow`, `subpageRow`, `card` |
| A setting one project may change | `helenite.settings` in the manifest and `ui.settings.saves` on its row; `ui.settings.onlyHere` on a row you store yourself |
| Which projects may use something | `ui.settings.vaultScope` |

## Copy

- A modal's title is a verb phrase ("Rename note", "Add a project"), and its action button repeats the verb ("Rename", "Add project"). Never "OK".
- Escape and a click on the backdrop cancel.
- Deleting always asks first and says it cannot be undone; `ui.action(el, 'delete', { app, subject, onClick })` does that for you.
- Sentence case, and name the thing ("Delete Notes", not "Delete").

## In project apps

`@helenite/ui-kit` re-exports the parts that draw into the page with the same signatures, and adds overlays (`confirm`, `prompt`, `choose`, `form`, `menu`, `notice`) drawn by the host through the app's `api`. Not all of those work yet; see [vault-apps.md](./vault-apps.md#the-ui-kit).

## Check a project

A checker says where a plugin, project app or theme drifts from the design system, and what to use instead. Plugin Studio's **Check** page shows it for the projects in the open project; the same rules run from a terminal, from a helenite-extras checkout:

```
node scripts/design-check.mjs <folder>... [--json] [--kind plugin|app|theme|code]
```

From the Helenite app's repository the script is `extras/scripts/design-check.mjs`. It works on any folder, including `.helenite/themes/<Name>`, which no app may read. Each line is `file:line  rule  reason -> use`, with the Design System page to open. It exits 0 when it finds nothing, 1 with findings, 2 on bad usage. The kind comes from the folder (`app.md`: app; `theme.css` and `manifest.json` with no `main.js` or `src/`: theme; `manifest.json`: plugin; else code), unless `--kind` says it. It reads CSS, JavaScript and TypeScript, and skips `node_modules`, `dist`, `vendor`, tests, `*.config.*` files, `ui-kit.js`, `ui-kit.css`, generated files and, beside `src/` and a build config, the built `view.js`, `view.css` and `main.js`. Linked folders are not followed.

It reads the code as text, so it misses what is built at run time (an element made by your own helper, a class name put together from parts).

### Rules for plugins, apps and code

| Rule | Finds | Use |
| --- | --- | --- |
| `colour` | A hex, `rgb()`, `hsl()` or named colour in a declaration (custom properties too); in code, a string that is a colour or a colour in an inline style | A theme variable (`--text-*`, `--background-*`, `--color-*`, `--shadow-*`). `transparent`, `currentColor`, `inherit` and a `var()` fallback are fine |
| `spacing` | A px in padding, margin or gap that equals a `--size-*` token | That token. 0, 1px and values off the scale are fine |
| `radius` | A px radius that equals a `--radius-*` token | That token |
| `font` | A literal font family, a px size or numeric weight that has a token, in `font` too | `--font-interface`, `--font-text`, `--font-monospace`, `--font-ui-*`, `--font-medium`… |
| `control` | A button, input, select, textarea, table or dialog built by hand, `new Notice()`, `window.confirm`, `prompt` or `alert` | The part |
| `window-width` | A `@media` query on the window's width, which does not change when a panel is resized | A container query (`@container`) in `ui.responsive` or an element with `container-type: inline-size`, or `ui.columnGrid` |
| `restyle` | A rule that changes the look (colour, background, border, radius, shadow, font, padding, height) of a `.hel-*` class or of a bare control element | A part's option or a `--hel-*` variable; a look no part has goes into the design system. Layout is yours |
| `unknown` | A `hel-` class or `--hel-` variable the design system does not have | The closest name; your own names do not start with `hel-` |
| `tooltip` | A tooltip drawn by hand: an element given `role="tooltip"`, or a class named like a tip (`.my-tip`, `.card-tooltip`) placed with `position: fixed` or `absolute` | A `title` or an icon button's `aria-label`, which an app frame and the host show as Helenite's tooltip; `showTooltip` from `@helenite/ui-kit` for a label at a place; `setTooltip` in a plugin |
| `words` | “vault” in a label, sentence or manifest name or description (not an id, a path, a log call or “Obsidian vault”) | “project”, the project's name or “All projects” |
| `projects` | A switch between projects built by hand: a segmented control or dropdown whose options are the old words ("All vaults", or two of "You", "Yours", "This vault", "This project", "All projects"), a toggle named with one, or a call to the retired `ui.settings.scopeBar` | `ui.projectFilter` for which projects a page shows; `helenite.settings` in the manifest with `ui.settings.saves`, or `ui.settings.onlyHere`, for a setting one project may change; `ui.settings.vaultScope` for which projects may use something |

### Rules for themes

Setting variables is a theme's job, so a theme is checked only for these:

| Rule | Finds | Use |
| --- | --- | --- |
| `unknown` | A `hel-` class or `--hel-` variable that does not exist | The closest name |
| `root-var` | A `--hel-*` variable declared on `:root`, where it resolves to nothing | `body`, `.theme-light` or `.theme-dark` |
| `part-colour` | A literal colour in a `.hel-*` rule | A variable set under `.theme-light` and `.theme-dark` |
| `obsidian-class` | `.mod-cta` or `.mod-warning` styled without a `hel-` class | `.hel-button.mod-cta` |

### Keep a finding

Where the code is right, say why in a comment on the finding's line, or alone on the line above:

```css
/* hel-ignore colour: the brand's own green */
.stars { --hel-rating-color: #00c030; }
```

In code it is `// hel-ignore <rule>: reason`. Ignored findings are listed apart, with their reason. A comment with no reason, or with a rule that does not exist, ignores nothing and is a finding itself (`ignore`).
