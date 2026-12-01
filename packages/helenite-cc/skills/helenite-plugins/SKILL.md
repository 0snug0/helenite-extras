---
name: helenite-plugins
description: How to write, scope, load and debug a Helenite (Obsidian-API compatible) plugin. Use when the user wants a new sidebar view, ribbon item, command, settings tab or other UI in Helenite.
---

# Writing a Helenite plugin

Helenite implements the Obsidian plugin API (clean room). A plugin is a folder with `manifest.json` (`id`, `name`, `version`, `minAppVersion`) and `main.js` (CommonJS, `require('obsidian')`).

**Scope.** Vault plugins live in `<vault>/<configDir>/plugins/<id>/` (`.helenite` for vaults, `.obsidian` for Home) and apply to that vault only. Global plugins apply everywhere. Rule: anything tied to this vault's own notes or apps is a vault plugin; generic capabilities are global; when unclear, ask the user with a choice question.

**Prefer the launcher.** "Give me quick access to X" is usually an entry in the Apps view: `apps_add_entry`, not a new plugin. Write a plugin only for genuinely new UI.

**Workflow.**
1. `plugin_scaffold {id, scope, template}` with template `sidebar-view`, `ribbon-action`, `command` or `settings-tab`.
2. Edit `main.js` (read it first; the scaffold is a working starting point).
3. `plugin_reload {id}`; check `plugin_logs {id}` for errors.
4. `view_screenshot` to see the result; fix and reload until it looks right.

**A plugin as a project** (TypeScript, a build, tests), in a helenite-extras checkout (or `extras/` in the app): `node packages/create-helenite/bin.mjs <dir> --template plugin` writes one (manifest with a `"helenite": "^0.1.0"` range, `src/main.ts` with a command, ribbon form and settings tab, a test, `types/helenite.d.ts`), then `npm install && npm run build` and copy `dist/` into the plugins folder. Guide: `docs/dev/getting-started.md` and `docs/dev/plugins.md`.

**UI.** Use the `helenite` module's parts (`import { ui } from 'helenite'`: `ui.button`, `ui.table`, `ui.form`, `ui.settings.section`/`subpageRow`, `ui.notice`, ...) rather than hand-built DOM; `docs/dev/design-system.md` says which part fits, `docs/design-system/README.md` has every option. A plugin that must also run in Obsidian wraps `require('helenite')` in a `try`. Before reporting, run the design-system check on the plugin's folder (`node scripts/design-check.mjs <folder>` in helenite-extras, `extras/scripts/…` in the app's repository) and fix what it names, or keep one with `hel-ignore <rule>: reason` ("Check a project" in `docs/dev/design-system.md`).

**Back and Forward (required).** Every view must work with the Back and Forward buttons at the top of its tab. Anything the user would call another screen (a tab in the view, an opened item, a step) lives in `getState` / `setState`, and a click moves there with `this.leaf.setViewState({ type: VIEW, state })`, never by redrawing straight from the handler: the history records view states only. `setState` draws at once and sets `result.history = true` (for Obsidian). Filters and expanded rows are not screens. Keep the view header. Example: "Back and Forward" in `docs/dev/plugins.md`. Check it with the buttons before reporting.

**Responsive (required).** Every view must still work when its panel is resized: lay out from the view's own width, never the window's (`@media`, `100vw`, `window.innerWidth`). `ui.responsive(this.contentEl, { render: (el, format) => … })` redraws as the width crosses `narrow` (under 480px), `medium` and `wide` (760px) (`this.register(() => view.stop())`, `view.redraw()` for new data); `ui.columnGrid(el, { min })` re-wraps cards; `@container` rules restyle. Keep what the user typed or opened in your own state, since a redraw replaces the drawing. Check it from wide to about 300px before reporting. Guide: "Responsive layouts" in `docs/dev/panes.md`.

**A design per pane.** A view can be dragged to a side panel, so a view with more than a simple list draws two designs from the same data: `ui.watchPane(this.contentEl, () => this.render())` (call `watch.refresh()` in `onResize()`, `watch.stop()` on unload) and `watch.pane.compact` picks one. Compact keeps one primary action, `ui.listRow`s in `ui.listGroup`s with counts, errors, and a row menu or ⋯ menu for the rest; offer "Open in right sidebar" as a command. One view type, not two. Guide: `docs/dev/panes.md`.

**API essentials.** `class X extends Plugin { async onload() {…} onunload() {…} }`; `this.addCommand`, `this.addRibbonIcon`, `this.registerView`, `this.addSettingTab`, `this.loadData()/saveData()`, `this.registerEvent(app.workspace.on(...))`, `this.app.vault.read/modify/getMarkdownFiles`, `this.app.metadataCache.getFileCache(file)`, `ItemView`, `Modal`, `Notice`, `Setting`. Style with theme CSS variables (`var(--background-primary)`, `var(--text-normal)`), never hard-coded colours. Clean up everything in `onunload` (use `register*` helpers).

## Code rules

Write modules, not one big file: no hand-written source file over 500 lines (generated output, tests, fixtures and vendor code are exempt). One definition lives in `rules/code-rules.json` of helenite-extras, explained in `docs/dev/code-rules.md`. Edit `src/`, never the built `view.js`; check with `npm run check:size` (scaffolded projects have it).
