---
name: helenite-plugins
description: Reference for Helenite (Obsidian-API compatible) plugins - scope, the plugin_scaffold/plugin_reload tools, the helenite ui parts, Back/Forward and responsive rules, and the API. Use when writing, changing or debugging plugin code. To turn a new plugin idea into a built plugin, start with helenite-plugin-creator, which loads this skill.
---

# Writing a Helenite plugin

Helenite implements the Obsidian plugin API (clean room). A plugin is a folder with `manifest.json` (`id`, `name`, `version`, `minAppVersion`) and `main.js` (CommonJS, `require('obsidian')`).

**Scope.** Vault plugins live in `<vault>/<configDir>/plugins/<id>/` (`.helenite` for vaults, `.obsidian` for Home) and apply to that vault only. Global plugins live in Home's plugins folder and apply everywhere (`plugin_scaffold` scope `vault` or `global`). Rule: anything tied to this vault's own notes or apps is a vault plugin; generic capabilities are global; when unclear, ask the user with a choice question.

**Prefer the launcher.** "Give me quick access to X" is usually an entry in the Apps view: `apps_add_entry`, not a new plugin. Write a plugin only for genuinely new UI.

**Workflow.**
1. `plugin_scaffold {id, scope, template}` with template `sidebar-view`, `ribbon-action`, `command` or `settings-tab`. It writes into the live vault (or Home), not your working directory; when you write plugin files yourself, use the vault root from the `[Helenite]` context line or `helenite_context`, never a worktree's copy.
2. Edit `main.js` (read it first; the scaffold is a working starting point).
3. `plugin_reload {id}`; check `plugin_logs {id}` for errors. `plugin_reload` also loads a folder `plugin_scaffold` (or you) just wrote: it scans the plugin folders again for an id it does not know. That turns it on for this run only; tell the user to switch it on in Settings (its plugin list) to keep it after a restart. Once loaded, a change to the plugin's files reloads it.
4. Open the view (`workspace_open {kind: 'view', viewType}`) and `view_screenshot` with the view type as target; fix and reload until it looks right. Walk its screens with Back and Forward, and report what `plugin_logs` showed (an empty list is "no errors").

**A plugin as a project** (TypeScript, a build, tests): `node <create-helenite>/bin.mjs <dir> --template plugin` (skill helenite-app-frameworks says where `<create-helenite>` is; keep the project outside the vault) writes one (manifest with a `"helenite": "^0.1.0"` range, `src/main.ts` with a command, ribbon form and settings tab, a test, and `@helenite/types` from npm for the `helenite` module's types; `npm update @helenite/types` takes newer ones), then `npm install && npm run build` and copy `dist/` into the plugins folder. Guide: `docs/dev/getting-started.md` and `docs/dev/plugins.md`.

**UI.** Use the `helenite` module's parts (`import { ui } from 'helenite'`: `ui.button`, `ui.table`, `ui.form`, `ui.settings.section`/`subpageRow`, `ui.notice`, ...) rather than hand-built DOM; `docs/dev/design-system.md` says which part fits, `docs/design-system/README.md` has every option. A plugin that must also run in Obsidian wraps `require('helenite')` in a `try`. Before reporting, run the design-system check on the plugin's folder (`node scripts/design-check.mjs <folder>` in helenite-extras, `extras/scripts/…` in the app's repository) and fix what it names, or keep one with `hel-ignore <rule>: reason` ("Check a project" in `docs/dev/design-system.md`).

**Back and Forward (required).** Every view must work with the Back and Forward buttons at the top of its tab. Anything the user would call another screen (a tab in the view, an opened item, a step) lives in `getState` / `setState`, and a click moves there with `this.leaf.setViewState({ type: VIEW, state })`, never by redrawing straight from the handler: the history records view states only. `setState` draws at once and sets `result.history = true` (for Obsidian). Filters and expanded rows are not screens. Keep the view header. Example: "Back and Forward" in `docs/dev/plugins.md`. Check it with the buttons before reporting.

**Responsive (required).** Every view must still work when its panel is resized: lay out from the view's own width, never the window's (`@media`, `100vw`, `window.innerWidth`). `ui.responsive(this.contentEl, { render: (el, format) => … })` redraws as the width crosses `narrow` (under 480px), `medium` and `wide` (760px) (`this.register(() => view.stop())`, `view.redraw()` for new data); `ui.columnGrid(el, { min })` re-wraps cards; `@container` rules restyle. Keep what the user typed or opened in your own state, since a redraw replaces the drawing. Check it from wide to about 300px before reporting. Guide: "Responsive layouts" in `docs/dev/panes.md`.

**A design per pane.** A view can be dragged to a side panel, so a view with more than a simple list draws two designs from the same data: `ui.watchPane(this.contentEl, () => this.render())` (call `watch.refresh()` in `onResize()`, `watch.stop()` on unload) and `watch.pane.compact` picks one. Compact keeps one primary action, `ui.listRow`s in `ui.listGroup`s with counts, errors, and a row menu or ⋯ menu for the rest; offer "Open in right sidebar" as a command. One view type, not two. Guide: `docs/dev/panes.md`.

**API essentials.** `class X extends Plugin { async onload() {…} onunload() {…} }`; `this.addCommand`, `this.addRibbonIcon`, `this.registerView`, `this.addSettingTab`, `this.loadData()/saveData()`, `this.registerEvent(app.workspace.on(...))`, `this.app.vault.read/modify/getMarkdownFiles`, `this.app.metadataCache.getFileCache(file)`, `ItemView`, `Modal`, `Notice`, `Setting`. Style with theme CSS variables (`var(--background-primary)`, `var(--text-normal)`), never hard-coded colours. Clean up everything in `onunload` (use `register*` helpers).

## Code rules

Write modules, not one big file: no hand-written source file over 500 lines; split before it grows past that. Generated and built files, tests, fixtures, type declarations and vendored code are exempt. The one definition is `rules/code-rules.json` in helenite-extras (`extras/` in the app's repository), explained in `docs/dev/code-rules.md`. Edit the source, never a built file: a TypeScript project's `src/`, not its bundled `main.js` (a single-file plugin's `main.js` is its source). Before saying a change is done, run `npm run check:size` in a project made by `create-helenite` (it copies the rules and the checker in), or `node <create-helenite>/vendor/scripts/check-file-size.mjs <src folder>` for anything else (`scripts/check-file-size.mjs` in a helenite-extras checkout; skill helenite-app-frameworks says where `<create-helenite>` is).
