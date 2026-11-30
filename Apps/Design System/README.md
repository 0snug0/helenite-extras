# Design System

A Helenite vault app that shows the design system: every `@helenite/ui-kit` part live with code you can edit and run, and the current theme's tokens.

## Files

| File | What it is |
| --- | --- |
| `app.md` | The manifest (frontmatter) and the app's own docs (body). `theme: inherit` loads the user's theme in the frame; `isolate` keeps the design system's own look. |
| `view.js` | The view: the Components and Tokens tabs. It reports each screen (a page, and the component shown) to the tab, so Back and Forward walk them. |
| `pages/components/index.js` | One part at a time: preview and its editable code. Run imports the edited code as a `blob:` module (`code: true` in `app.md`) and shows its errors in the preview. |
| `pages/tokens/index.js` | Every CSS variable in the frame, grouped in a table with a preview. |
| `sections.js` | The demos: Helenite's Settings gallery adapted for a frame, plus ui-kit's own parts. Generated; do not edit it. |
| `vendor/ui-kit.js` | `@helenite/ui-kit`, bundled. Generated; do not edit it. |
| `ui-kit.css` | `@helenite/ui-kit`'s stylesheet (card grid, posters, picker, calendar strip), copied unchanged. Generated; do not edit it. |

There is no build step and no CSS of the app's own: Helenite loads `view.js` as an ES module, and the frame already styles every `@helenite/ui` part. The committed files are all the app needs.

## Regenerating

From the helenite-extras folder:

```
node scripts/design-system-app.mjs          # writes sections.js, vendor/ui-kit.js and ui-kit.css
node scripts/design-system-app.mjs --check  # exits 1 when one is stale
```

`vendor/ui-kit.js` and `ui-kit.css` come from `packages/ui-kit`, so any helenite-extras checkout can rebuild them (after `pnpm install`). `sections.js` comes from the Settings gallery in the Helenite app (`plugins/core-settings/src/gallery`): it is rebuilt only when this repository is mounted at `extras/` in the app, or when `HELENITE_APP_DIR` names a checkout of it. Elsewhere the committed file is kept.

A new or changed gallery demo follows by itself. What a frame needs differently is in `scripts/design-system-app/frame.mjs` (small edits, and which demos are plugin-only), and the app's own demos are in `scripts/design-system-app/demos/`. The generator stops, naming the demo, when an edit no longer fits.

## Not shown

`ui.dialog` and `ui.settings.*` exist only in the `helenite` module that plugins use: a frame cannot draw its own content in a host modal (it sends a spec: `confirm`, `prompt`, `choose`, `form`, `modal`), and settings rows belong to Helenite's Settings window. The "Plugin-only parts" demo says so; see them in Home's Settings, Design system. The standard actions, `moreButton`, `menuButton` and the pane header are ui-kit parts and are shown.

## Install it

Open helenite-extras as a vault and the app is there. In another vault, copy this folder into the vault's `Apps` folder, for example `<vault>/Apps/Design System/`. Open it with "Apps: Open app…", or embed it in a note. It declares no network, vault, secret or connector access. It declares `code: true`, so it can run the code you edit; that code gets the same access as the app, which is none.
