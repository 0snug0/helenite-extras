---
name: helenite-apps
description: Reference for Helenite vault apps (micro-apps) - the package format, manifest, sandbox and capability api, connectors, jobs, multi-page apps, routing and deep links. Use when changing or debugging an app under the vault's Apps folder, or when you need the manifest or api details. To create a new app, start with helenite-app-frameworks.
---

# Micro-apps

An app is a folder (usually `Apps/<Name>/`; a vault can list more app folders, such as `extras/Apps`, in `<configDir>/app-folders.json` as `{ "folders": [...] }`: see "More app folders" in `docs/dev/vault-apps.md`) with:

```
app.md        manifest (frontmatter) + human docs
view.js       export default async function mount(root, api) → dispose
view.css      theme CSS variables only
jobs/*.js     export default async function run(api, { log }) → JSON
tests/*.test.js
```

Manifest keys: `helenite-app: 1`, `id` (`/^[a-z][a-z0-9-]{1,40}$/`), `name`, `version`, `description`, `trust: sandboxed`, `views` (`id`, `title`, `icon`, `entry`, `style`, `placement: [tab, embed, sidebar, dock]`), `settings`, `secrets` (names only, UPPER_SNAKE, with `hosts`), `net` (exact origins), `vault.read` / `vault.write` (globs), `connectors`, `jobs` (`id`, `entry`, `every`), `code`, `theme` (`inherit`, the default, loads the user's theme and snippets in the frame; `isolate` does not).

Apps run sandboxed in an iframe: no Node, no direct network, no host DOM. They use the capability `api`: `api.vault.{read,write,list}`, `api.notes.{query,update}`, `api.store.{get,set,delete,all}`, `api.net.fetch` (host-scoped; secrets are bound to hosts and never readable), `api.secrets.{status,prompt}`, `api.workspace.{openNote,openApp,openUrl,openInbox}`, `api.view` (routing, below), `api.notify`, `api.agent.ask(text)` and `api.agent.complete(prompt, { model, effort })` (the model's reply text, one-shot, no tools; both need `agent: true` in the manifest), `api.inbox.{set,list,open,onChange}` (the app's own items in the user's inbox: `set(items)` replaces them, `[{ id, kind, title, sub?, tone?, toneLabel?, tag?, created?, params? }]`, and Open in the inbox comes back through `api.view.onNavigate` with `params`; `list()` gives only its own items and its sessions' questions; needs `inbox: { kinds: [...] }` in the manifest, and a kind not listed is refused), `api.workspace.openInbox()` (the Inbox view, cut down to this app), `api.connectors.<id>.*`. Embed in a note with a fenced block `helenite-app <id>`.

**Running built code** (`code: true`, only for a live editor or playground): the frame then allows `blob:` modules, so `import(URL.createObjectURL(new Blob([src], { type: "text/javascript" })))` works; revoke the URL after. `eval`, `new Function` and inline or `data:` scripts stay blocked, the code gets the same `api` as the app, a blob module cannot import the app's files by relative path, and the user is asked to approve it. Run only what the user chose to run, never a deep link's params. A code editor box is `textInput(parent, { multiline: true, code: true })`. More in "Running code the app builds" in `docs/dev/vault-apps.md`.

Tools: `app_list`, `app_open`, `app_reload`, `apps_add_entry` (`mcp__helenite__*`). Scaffold with the `create-helenite` script (skill `helenite-app-frameworks` says where it is and how to run it), then `app_reload` and `app_open`. `app_reload` rescans the apps and remounts the open views of one app (`appId`), or of all. An app's errors are in `plugin_logs` with the app id; `view_screenshot` shows what it draws. There is no tool that scaffolds or tests an app.

App UI: `@helenite/ui-kit` gives the design-system parts (`button`, `table`, `card`, ...) with the same signatures as plugins' `ui.*`. A frame cannot resolve package names: an app with no build step imports a bundled copy (`./ui-kit.js`), and a Vite app (`app-vite`, `app-docs`, `app-site`) depends on the npm package `@helenite/ui-kit`, which its build bundles (`npm update @helenite/ui @helenite/ui-kit` takes a newer one). Either calls `setBridge(api)` before any overlay. Today only `notice` works through the bridge (without options); `confirm`, `prompt`, `choose`, `form` and `menu` need host support that is not built yet.

After building UI, check it against the design system: `node scripts/design-check.mjs <app folder>` in helenite-extras (`extras/scripts/…` in the app's repository) names each hard-coded value, hand-built control and restyled part, and what to use instead; fix them, or keep one with `hel-ignore <rule>: reason` ("Check a project" in `docs/dev/design-system.md`).

`node <create-helenite>/bin.mjs <dir> --template app` writes a starter app (`app.md`, `view.js` with ui-kit, `ui-kit.js`), and `docs/dev/vault-apps.md` is the full guide (manifest keys, the `api`, the sandbox).

Plugin UI (settings tabs, modals, buttons, tables): use the `helenite` module's parts and follow `docs/design-system/README.md`; Settings, Design system shows each one live. Plugins: see the helenite-plugins skill and `docs/dev/plugins.md`.

**Responsive (required).** Every app must still work when its panel is resized: lay out from the app's own width, never the window's (`@media`, `100vw`). From `./ui-kit.js`: `responsive(root, { render: (el, format) => … })` redraws as the width crosses `narrow` (under 480px), `medium` and `wide` (760px); `columnGrid(el, { min })` re-wraps cards; `@container` rules restyle. Keep what the user typed or opened in your own state, since a redraw replaces the drawing. Check it from wide to about 300px. Guide: "Responsive layouts" in `docs/dev/panes.md`.

A design per pane: list the panes the app is made for in `placement`, and draw for the one it is in. `paneContext(root)` / `watchPane(root, render)` from `./ui-kit.js` give `{ region, compact, width }` (`compact` in a side panel or under 400px); `api.view.placement` follows a moved tab (`api.view.onPlacement(cb)`); CSS can use `html[data-placement="sidebar"]`. Compact keeps one primary action, one-line rows grouped with counts, and a way to everything else. Guide: `docs/dev/panes.md`.

For an app with several sections or state, or lists driven by notes, use the `helenite-app-frameworks` skill (`--template app-vite`, Vite + Preact) instead of hand-writing DOM code.

## Back and Forward (required)

Every app must work with the Back and Forward buttons at the top of its tab (also when editing an app that lacks it). The host only knows the screens the app reports: `api.view.page(params, { replace: true })` for the screen shown on load, `api.view.page(params)` on each change of screen, and `api.view.onNavigate(cb)` to draw the one Back, Forward or a deep link asks for. The `app-pages` shell does this for page switches, and a screen inside a page goes through `ctx.go(ctx.id, params)` drawn from `ctx.params` / `ctx.onParams` (an app whose `shell.js` has no `ctx.id` passes the page's own id). `app-vite` apps use `useRoute` / `watchRoute` (see helenite-app-frameworks).

Never draw a Back button; report each screen with `api.view.page` and let the tab's Back and Forward walk it. An opened item, a detail panel or a wizard step is its own route (`ctx.go(ctx.id, { id })`), so the tab's Back returns to the list. `design-check` fails an app with a "Back" / "Back to …" button, a lone `chevron-left` / `arrow-left` icon button, or `history.back()` / `router.back()`.

## Multi-page apps

Build ONE app with pages, not several apps, when the screens share services, secrets or data (Home, Movies, TV and Settings are one `media` app). The user approves one permission set, a Settings page can set the keys every page uses, and a page can deep-link to another. Keep separate apps only when they are unrelated or need different permissions.

Start with `node <create-helenite>/bin.mjs <dir> --template app-pages` (skill helenite-app-frameworks says where `<create-helenite>` is). It writes `view.js` (the page list: `NAV` and `PAGES`), `view.css` (spacing tokens), `pages/home` and `pages/about`, `ui-kit.js`, and `router.js` plus `shell.js`, copied from `templates/movie-tv/Apps/Media`. Do not edit those two copies; the worked example is `templates/movie-tv/Apps/Media` in helenite-extras (small page: `pages/settings`; mount, setup state and read-only deep link: `pages/movies`). Docs: "Pages and deep links" in `docs/dev/vault-apps.md`.

**Page contract.** `pages/<id>/index.js` is `export default async function mount(el, ctx)` returning an optional cleanup (a `PageMount`). `ctx` has `api`, `id` (the page's own id), `go(page, params)`, `params` (current, read when needed), `onParams(cb)` and `onHide(cb)` (each returns unsubscribe; `onHide` runs when the shell hides the page), `setStatus(service, "ok" | "down" | "unset")` for the status strip, and `store`, which is `api.store` with every key prefixed `<page>:` (pages cannot collide). Pages are imported on first visit, mounted once, then hidden and kept alive: timers, listeners and `onParams` subscriptions must be released in the cleanup, and a second visit calls `onParams` instead of remounting, so re-read `ctx.params` there. Hidden is not unmounted: a modal or overlay a page puts outside its own pane (on `document.body`) must close in `onHide`, or it stays over the next page. A page that throws (import or mount) gets an error pane with Retry; the nav keeps working, so remove anything the failed mount left behind before rethrowing. An unknown page id falls back to `home`.

**Deep links are read-only.** `openApp(id, { params })`, a note fence `helenite-app <id> page=tv id=abc` and `api.view.params` / `api.view.onNavigate(cb)` all carry params from whoever wrote a link. A page may open, focus or highlight what they name; it must NEVER mutate a service or the vault because of them (no add, delete, download, send). The Movies page once added a film from a link; do not repeat that. Param values are `[\w.:/-]{1,200}`, at most 10 keys, anything else is dropped.

**One manifest.** `net`, `vault.read`/`vault.write`, `connectors` and `secrets` are the union of what every page needs. Declare EVERY secret and setting any page uses, including the ones only the Settings page shows: the broker rejects an undeclared secret. Never mark a secret `required: true` at manifest level (one missing key would block every page); the page that needs it shows a setup state ("X is not set up yet", a button to Settings or `api.secrets.prompt(name)`) instead of failing. `api.settings` is read-only to an app and the host has no settings editor for apps, so a Settings page shows values and says which file to edit.

**Shared module state.** Every page runs in one frame and imports one copy of each `core/` module, so module-level state in `core/` (the ui-kit icon renderer, bridges, caches) is shared by every page: the last page to set it wins. Register per-page data into a shared registry (Media: `core/icons.js` `registerIcons`) instead of overwriting a global.

**Tokens.** Put spacing and sizes in one block of CSS custom properties on the shell (`--app-gap`, `--app-pad`, `--app-radius`, as in the template; Media uses `--media-*`), use only those and theme variables in page rules, and share rules through one scope class on every page root.

**Migrating older apps.** An app cannot read another app's store or secrets. Merge stores with a one-time script run on the vault (see `templates/movie-tv/setup/migrate-to-media.mjs`): copy each key as `<page>:<key>` into the new app's `.helenite/apps/<id>/store.json`, never overwrite an existing key, never touch the sources. Merge each old `settings.json` the same way (same key names). Secrets live in the keychain and cannot be copied: tell the user to set them again on the Settings page.

**Before telling the user it is done:** open the app (`app_open`), click every nav button and look at each page, walk back and forward through them with the tab's buttons, trigger one setup state and one deep link (`page=<id>` on the fence), confirm the nav still works after a page fails, take a screenshot of each page, read `plugin_logs` with the app id, and run the app's unit tests, if it has any, with a test runner. Fix what you saw, then report.

## Code rules

Write modules, not one big file: no hand-written source file over 500 lines; split before it grows past that. Generated and built files, tests, fixtures, type declarations and vendored code are exempt. The one definition is `rules/code-rules.json` in helenite-extras (`extras/` in the app's repository), explained in `docs/dev/code-rules.md`. Edit the source, never the build output: an `app-vite` app's `view.js` and `view.css` are built from `src/`, and a bundled `ui-kit.js` is a copy (a hand-written app's own `view.js` is its source). Before saying a change is done, run `npm run check:size` in a project made by `create-helenite` (it copies the rules and the checker in), or `node <create-helenite>/vendor/scripts/check-file-size.mjs <src folder>` for anything else (`scripts/check-file-size.mjs` in a helenite-extras checkout; skill helenite-app-frameworks says where `<create-helenite>` is).
