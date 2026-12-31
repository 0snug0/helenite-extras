# Design system (sample)

The plugin to copy when you write one for Helenite. It shows every part of the design system (`import { ui } from 'helenite'`) and **has no stylesheet**: no `styles.css`, no inline styles, no classes of its own. The parts bring the look, in light and dark, and follow the user's theme.

It keeps a small list of items so each part has something real to show. It is not a core plugin and is not enabled by default.

## Use it

```
node scripts/build-plugin.mjs sample-design-system
```

Copy `dist/manifest.json` and `dist/main.js` into `<vault>/.helenite/plugins/sample-design-system/`, restart Helenite and enable it in Settings, Plugins. Then:

- The **component** ribbon icon (or the command **Show design-system parts**) opens the parts tab. Its badge and the status bar count the open items.
- The **+** ribbon icon (or **Add item**) opens a form and answers with a notice.
- The plugin's settings tab shows the `ui.settings` parts.

## Where each part is

| File | Parts |
| --- | --- |
| `src/main.ts` | `form`, `prompt`, `notice`, `statusText` in the status bar, `countBadge` on a ribbon icon |
| `src/pages/cards.ts` (layouts) | `responsive`, `columnGrid`, `watchFormat`, `masterDetail`, `drawer` ([responsive layouts](../../../docs/dev/panes.md#responsive-layouts)) |
| `src/view.ts` | `tabs`, `paneHeader`, `densityAction`, `watchPane`, `paneContext` |
| `src/pages/items.ts` | `toolbar`, `searchInput`, `dropdown`, `segmented`, `listGroup`, `listRow`, `emptyState` |
| `src/pages/board.ts` | `board`, `moreButton`; in a side panel the same items as `listGroup`s ([panes](../../../docs/dev/panes.md)) |
| `src/pages/inputs.ts` | `button`, `field`, `textInput`, `toggle`, `slider`, `checkList`, `choiceList`, `pickerGrid`, `composer` |
| `src/pages/status.ts` | `callout`, `badge`, `statusDot`, `statusText`, `countBadge`, `chip`, `avatar`, `swatch`, `qrCode`, `meter`, `barChart`, `loadingState`, `loadingLine`, `emptyState`, `errorState`, `settings.row` |
| `src/pages/cards.ts` | `card`, `disclosure`, `breadcrumbs`, `toc`, `keyValue`, `codeBlock`, `diff`, `peek`, `thread`, `threadText` |
| `src/pages/dialogs.ts` | `confirm`, `prompt`, `choose`, `form`, `dialog`, `popover`, `menu`, `menuButton`, `action`, `STANDARD_ACTIONS` |
| `src/pages/floating.ts` | `floatingButton`, with `chat` and `composer` in its panel; `floatingBox` |
| `src/item-parts.ts` | `table`, a delete `action`, a menu's items, `dialog` with a side panel |
| `src/settings.ts` | `settings.section`, `row`, `summaryRow`, `subpageRow`, `openSubpage`, `card`, `vaultScope`, `onlyHere`, `projectFilter` |

Every part and its options are in [docs/design-system](../../../docs/design-system/README.md).

## What to copy

- **No CSS.** Lay controls out with `ui.toolbar` (a wrapping row), other small things in a settings row's `controlEl`, and group them under a `ui.settings.section` heading, in a view as much as in settings. Put a view's content in a `hel-page` element: it pads it and keeps cards and states apart. The only classes the sample adds are the design system's own `hel-page`, `hel-board-page` and `hel-toolbar-end`. If no part covers what you need, ask for a new part instead of styling your own.
- **Redraw after a change.** Parts do not watch your data: `save()` redraws the open views, except the Inputs and Dialogs pages, which hold what the user typed or opened. The board holds redraws while a card is dragged.
- **Confirm before deleting.** `ui.action(el, 'delete', { app, subject, onClick })` asks by itself.
- **Don't draw the scope bar yourself** unless your page edits two layers of settings and Helenite does not draw it for you. The one at the bottom of the settings tab is a demo.

## Screenshots

| | Light | Dark |
| --- | --- | --- |
| Items | ![Items, light](screenshots/items-light.png) | ![Items, dark](screenshots/items-dark.png) |
| Board | ![Board, light](screenshots/board-light.png) | ![Board, dark](screenshots/board-dark.png) |
| Inputs | ![Inputs, light](screenshots/inputs-light.png) | ![Inputs, dark](screenshots/inputs-dark.png) |
| Status | ![Status, light](screenshots/status-light.png) | ![Status, dark](screenshots/status-dark.png) |
| Cards | ![Cards, light](screenshots/cards-light.png) | ![Cards, dark](screenshots/cards-dark.png) |
| Dialogs | ![Dialogs, light](screenshots/dialogs-light.png) | ![Dialogs, dark](screenshots/dialogs-dark.png) |
| Settings | ![Settings, light](screenshots/settings-light.png) | ![Settings, dark](screenshots/settings-dark.png) |
| Add item | ![Add item form, light](screenshots/form-light.png) | ![Add item form, dark](screenshots/form-dark.png) |
