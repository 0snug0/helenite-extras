# Building for Helenite

These rules apply to every Helenite plugin, vault app and theme, wherever it is built. They are the one copy. The `helenite-extras` repo, every project made with `create-helenite`, and Helenite's own repository all load this file into their `CLAUDE.md`.

## Before you build UI

- Load the skill `helenite-build-workflow`, plus the one for what you are building: `helenite-plugins`, `helenite-apps` or `helenite-app-frameworks`. Helenite's agent plugin provides them. Follow their workflow and the [UI checklist](https://github.com/0snug0/helenite-extras/blob/main/docs/dev/app-build-workflow.md#ui-checklist).
- Draw a new screen or a layout choice before building it. Write a doc with `mockup` blocks (skill `helenite-docs`), one at normal width and one narrow. List the decisions to lock: placement, icon or text, one line or several, and what shows when empty. Get it approved first.

## While you build

- Build controls from the design system's `ui.*` parts (the `helenite` module) or `@helenite/ui-kit` for apps. See the [design system reference](https://github.com/0snug0/helenite-extras/tree/main/docs/design-system). If a part is missing, add it to the design system rather than hand-rolling one.
- Take colours, sizes and spacing from the theme's CSS variables, never hard-coded values.
- Prefer an icon to a word. A common action is an icon-only Lucide button with a tooltip: new or add `plus`, edit `pencil`, run or start `play`, pause `pause`, stop `square`, open the full view `arrow-up-right`. Use words only where no icon is clear. Draw mockups the same way. No emoji.
- The New (or add) button is always the last button at the top right of a view, panel or widget. Other header buttons sit to its left.
- A row of headline numbers stays on one line. If it cannot, show one per line, label then value. Never wrap it into an uneven grid.
- Hover text must always be fully readable inside the app or pane. Give an element a `title`, or an icon button an `aria-label`: every vault app frame shows it as the design system's tooltip (`ui.tooltip`), and a plugin calls the host's `setTooltip`. For a label at a place of your own (a calendar card), call `showTooltip` from `@helenite/ui-kit`. It wraps to the pane, stays 4 px inside every edge and goes above when there is no room below. Never draw a tooltip yourself: `design-check` flags one (rule `tooltip`).
- Report every screen to the tab's history, so Back and Forward work. Never draw a Back button inside an app: report each screen with `api.view.page` and let the tab's Back and Forward walk it. `design-check` fails an app that draws one.
- Keep every hand-written source file under 500 lines. Run `npm run check:size` (or `pnpm check:size`) and see the [code rules](https://github.com/0snug0/helenite-extras/blob/main/docs/dev/code-rules.md).
- Edit sources, never a built `main.js` or `view.js`.

### Projects

- Two words only: **All projects** and the project's name.
- Text people read says "project", never "vault": labels, tooltips, commands, notices, errors and manifest descriptions. Ids, file formats, the plugin API and logs keep `vault`, and so does what Obsidian names itself. `design-check` flags one (rule `words`).
- Most screens need no control: a screen that holds one project's things says nothing about projects. Add one only when a screen holds more than one project.
- Seeing: the project filter, `ui.projectFilter` (`projectFilter` from `@helenite/ui-kit` in an app), first in the header, or first in the second row when narrow. The whole page follows it. A page that always covers every project shows its read-only form (`readOnly: true`).
- Settings: a setting is for all projects. Declare in the manifest (`helenite.settings`) what one project may change, and name each row's key with `ui.settings.saves`; Helenite draws the icon. A row you store yourself takes `ui.settings.onlyHere`. Never draw a switch.
- Access: which projects may use something is `ui.settings.vaultScope`.
- Never build your own version of these three. `design-check` flags one (rule `projects`).

### Hovers

A tooltip shows only when it says something the screen does not, and never two at once.

| You have | Use | Shows after |
|---|---|---|
| An icon with no words | Tooltip: what it does | 0.5 s |
| A button or link whose result its words do not say | Tooltip: what happens | 0.5 s |
| Text cut short | Tooltip: the full text. Automatic, write nothing | 0.5 s |
| A short figure or mark, such as `2 / 5` | Tooltip: what it means | 0.5 s |
| Words already on screen in full | Nothing | |
| Details that are nowhere on screen, such as a date | Put them in the row, or in a peek | |
| More of the same thing, such as all the tasks of a card that lists three | `ui.peek`: it grows in place, and never moves its neighbours | 1 s |
| Something you must know before you act | Text on the screen, never a hover | |

Both tooltips enforce two of these: a label whose words can all be read in its element shows nothing (or the cut text in full, under the cut part), and the `title` of everything around the pointer is held aside until it leaves.

## Before you say it is done

- Run the design check: Plugin Studio's Check page in Helenite, or `node scripts/design-check.mjs <folder>` in a `helenite-extras` checkout. Fix what it finds.
- Take a `view_screenshot` of each screen you changed: normal and narrow width, light and dark theme, the empty state and long text. Fix what is off.
- Say which checklist rows you verified and what `plugin_logs` showed.

## Closing a queue ticket

A ticket never dead-ends.

- A ticket whose result is a proposal, list, plan or design with work still to do is not finished there. When the user wants the things themselves, make it an initiative with one task per item, and each task produces that item.
- Before closing, file those tasks (as the queue allows) or ask the user which to build (`queue_close` with `questions`).
- A ticket that asks for something made is done only when it exists. A plan or a script is not it.
- End every closing note with what the user needs to do next, or "Nothing for you to do".
