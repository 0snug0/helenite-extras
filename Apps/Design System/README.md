# Design System

A Helenite vault app that shows the design system: every `@helenite/ui-kit` part live with code you can edit and run, and the current theme's tokens.

## Files

This folder holds only the build. The source is [`packages/design-system-app`](../../packages/design-system-app), a Vite and Preact project (made with `create-helenite --template app-vite`).

| File | What it is |
| --- | --- |
| `app.md` | The manifest (frontmatter) and the app's own docs (body), copied from the source by the build. `theme: inherit` loads the user's theme in the frame; `code: true` lets the app run the code you edit. |
| `view.js`, `view.css` | Built by Vite from the source, with `@helenite/ui-kit` and its stylesheet bundled in. Do not edit them. |

In the source:

| File | What it is |
| --- | --- |
| `src/App.jsx` | The tab strip and the two pages. Where the app is (`page`, `section`) is the route, so the tab's Back and Forward buttons walk the pages and the components. |
| `src/pages/Components.jsx` | Every part's demo on one page that scrolls, beside the contents. The part in view is the route's `section` (`src/spy.js` works out which). |
| `src/pages/Contents.jsx` | The contents, ui-kit's `toc`: a panel with a filter when wide, that folds and hides (kept in the app's store); a column of ticks when narrow or hidden. |
| `src/demo.js` | One demo: the preview above its editable code. Run imports the edited code as a `blob:` module and shows its errors in the preview, with the editor's line. |
| `src/pages/Tokens.jsx`, `src/tokens.js` | Every CSS variable in the frame, grouped in a table with a swatch of each. |
| `src/Kit.jsx` | Draws ui-kit parts (plain DOM functions) into a Preact element. Every control is a kit part; `src/style.css` is layout only. |
| `src/sections.generated.js` | The demos: Helenite's Settings gallery adapted for a frame, plus ui-kit's own parts. Generated; do not edit it. |
| `test/app.test.jsx` | Mounts the app in happy-dom: every demo draws without an error, and the route follows the pages and components. |

## Building

From the helenite-extras folder:

```
pnpm install
node scripts/design-system-app.mjs                         # regenerates src/sections.generated.js
pnpm --filter @helenite/design-system-app build            # writes view.js, view.css and app.md here
pnpm --filter @helenite/design-system-app test
node scripts/check-file-size.mjs packages/design-system-app/src
```

`sections.generated.js` comes from the Settings gallery in the Helenite app (`plugins/core-settings/src/gallery`): it is rebuilt only when this repository is mounted at `extras/` in the app, or when `HELENITE_APP_DIR` names a checkout of it. Elsewhere the committed file is kept, and a test fails while it is stale.

A new or changed gallery demo follows by itself. What a frame needs differently is in `scripts/design-system-app/frame.mjs` (small edits, and which demos are plugin-only), and the app's own demos are in `scripts/design-system-app/demos/` (a demo may `return` a cleanup, run before the preview is drawn again). The generator stops, naming the demo, when an edit no longer fits. A new demo also needs its id and title in `DS_SECTIONS` in `scripts/plugin-studio-docs.mjs`, so Plugin Studio links to it (a test checks the two match).

## Not shown

`ui.dialog` and `ui.settings.*` exist only in the `helenite` module that plugins use: a frame cannot draw its own content in a host modal (it sends a spec: `confirm`, `prompt`, `choose`, `form`, `modal`), and settings rows belong to Helenite's Settings window. The "Plugin-only parts" demo says so; see them in Home's Settings, Design system.

## Install it

Open helenite-extras as a vault and the app is there. In another vault, copy this folder into the vault's `Apps` folder, for example `<vault>/Apps/Design System/`. Open it with "Apps: Open app…", or embed it in a note. It declares no network, vault, secret or connector access. It declares `code: true`, so it can run the code you edit; that code gets the same access as the app, which is none.
