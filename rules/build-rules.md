# Building for Helenite

These rules apply to every Helenite plugin, vault app and theme, wherever it is built. They are the one copy. The `helenite-extras` repo, every project made with `create-helenite`, and Helenite's own repository all load this file into their `CLAUDE.md`.

## Before you build UI

- Load the skill `helenite-build-workflow`, plus the one for what you are building: `helenite-plugins`, `helenite-apps` or `helenite-app-frameworks`. Helenite's agent plugin provides them. Follow their workflow and the [UI checklist](https://github.com/0snug0/helenite-extras/blob/main/docs/dev/app-build-workflow.md#ui-checklist).
- Draw a new screen or a layout choice before building it. Write a doc with `mockup` blocks (skill `helenite-docs`), one at normal width and one narrow. List the decisions to lock: placement, icon or text, one line or several, and what shows when empty. Get it approved first.

## While you build

- Build controls from the design system's `ui.*` parts (the `helenite` module) or `@helenite/ui-kit` for apps. See the [design system reference](https://github.com/0snug0/helenite-extras/tree/main/docs/design-system). If a part is missing, add it to the design system rather than hand-rolling one.
- Take colours, sizes and spacing from the theme's CSS variables, never hard-coded values.
- No emoji. Every icon-only button has a Lucide icon and a tooltip.
- Hover text must always be fully readable inside the app or pane. Prefer `title`, `aria-label` or the host's `setTooltip` (plugins). A tooltip you draw yourself is `position: fixed` in viewport coordinates, `box-sizing: border-box`, `max-width: min(28em, calc(100vw - 8px))` with `overflow-wrap: anywhere`, and kept 4 px inside the viewport on every side: it goes above when there is no room below. One tip at a time. See `templates/work-home/setup/home-app/src/lib/tooltip.js` (`tipPosition`, `showTipFor`).
- Report every screen to the tab's history, so Back and Forward work. Never draw a Back button inside an app: report each screen with `api.view.page` and let the tab's Back and Forward walk it. `design-check` fails an app that draws one.
- Keep every hand-written source file under 500 lines. Run `npm run check:size` (or `pnpm check:size`) and see the [code rules](https://github.com/0snug0/helenite-extras/blob/main/docs/dev/code-rules.md).
- Edit sources, never a built `main.js` or `view.js`.

## Before you say it is done

- Run the design check: Plugin Studio's Check page in Helenite, or `node scripts/design-check.mjs <folder>` in a `helenite-extras` checkout. Fix what it finds.
- Take a `view_screenshot` of each screen you changed: normal and narrow width, light and dark theme, the empty state and long text. Fix what is off.
- Say which checklist rows you verified and what `plugin_logs` showed.
