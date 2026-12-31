---
name: helenite-app-frameworks
description: Create or build a Helenite project app (a dashboard, tracker, or any app with its own data or made from notes; Vite, Preact, React) once its kind and design are settled; for a new idea load helenite-idea first. Says where the create-helenite scaffolder is in the packaged Helenite and how to author the app with a framework (Preact today, others as adapters) built by Vite into plain view.js and view.css, with a database of its own (useData) or the user's markdown notes (useNotes). For the manifest, the api and multi-page apps, see helenite-apps.
---

# Apps with a framework and Vite

A new idea with no approved design yet? Load `helenite-idea` first: it picks the kind, draws it and gets approval, then comes back here.

A framework is only an authoring layer. Vite compiles `src/` into `build/view.js` and `build/view.css` in the app's folder, beside `app.md`; the sandboxed frame loads those two files exactly as it loads a hand-written app. Manifest, permissions, CSP and `api` are unchanged. Never reach outside them: no network from the frame, no `localStorage` (use `api.store`), secrets only as `{{secret:NAME}}` through `api.net.fetch`.

## When to use it

- **Use it** for an app with more than one section, state (selected year, open panel, filters), or lists of records or notes: dashboards, trackers, reading lists.
- **Keep `--template app`** for a tiny single-card app. Keep hand-written pages that already work (the Media app's pages); migrate them one page at a time, only when asked.
- Pages of a multi-page app can be built this way too: the built module's default export works as `(host, ctx)`.
- **Use `--template app-site`** for a website or landing page: pages of sections (`<Hero>`, `<Features>`/`<Feature>`, `<Faq>`/`<Question>`, `<Cta>`) in `content/*.mdx`, listed in `content/site.json` (name, pages, the bar's button, footer). It reads no notes.
- **Use `--template app-docs`** for documentation: pages in Mintlify's format (`content/docs.json` and `.mdx`).
- Both content templates (not `app-vite`, whose pages need the project's data) also export a static website: `npm run build:web` writes `web/` in the project (one `index.html` per page, readable without script, plus `view.js`, `view.css`, `web.js` and `helenite.css`). It is not part of the project app. Serve it with `npx serve web`. Why Vite and not Astro or Next: `docs/dev/app-platforms.md` in helenite-extras.

## Start

The scaffolder is `create-helenite`. In the Helenite app it is at `../../tools/create-helenite/bin.mjs` relative to this skill's base directory (shown when the skill loads); in a helenite-extras checkout (or `extras/` in the app) it is `packages/create-helenite/bin.mjs`. Needs `node` and `npm` on PATH and network for `npm install`.

**The source lives in the app's folder in the project: `<vault>/Apps/<Name>/`.** `app.md`, `package.json`, `src/` and `vite.config.mjs` are the app's source; the build writes `view.js` and `view.css` into `build/` there. `build/` and `node_modules/` are git-ignored (the scaffold writes the `.gitignore`) and never committed. Helenite skips `node_modules/`, `src/` and `build/` when it indexes and watches the project, and loads `view.js` and `view.css` from `build/` first, then from the app folder, so the manifest keeps `entry: view.js` and `style: view.css`.

```
node <create-helenite>/bin.mjs "<vault>/Apps/My App" --template app-vite --name "My App"
cd "<vault>/Apps/My App" && npm install && npm run build     # npm run watch keeps rebuilding
```

`<vault>` is the project root from the `[Helenite]` context line or `helenite_context` (`vault.root`). Outside a queue ticket, edit the app in the project directly. A ticket session runs in a git worktree of the project repository: it edits the app's source in its own worktree and commits it, and Helenite builds the app after the ticket merges. You do not have to run the build yourself: `app_reload` (like the app tab's Reload button and the command "Apps: Build and reload apps") installs the dependencies when `node_modules/` is missing, runs `npm|pnpm|yarn run build`, then reloads. Then `app_open` (it opens behind the user's tab, in a tab that closes by itself), and tell the user to approve the permission prompt. `--app-dir` and `~/.helenite-app-src` are gone. To move an old source tree (one with `helenite.json` and an `appDir`) into the project: `node <create-helenite>/bin.mjs --adopt <old-project> [--dry-run]`; it copies the source into the app folder, leaves the old folder as it was, and you then press Reload.

Frameworks available are the folders under `templates/app-vite/adapters/` (`preact` default, `vanilla`). The CLI lists them when `--framework` is wrong. Choose Preact unless the user names another; it has the React API you know.

## As a Claude artifact

When the user picked a Claude artifact (`helenite-idea`), one source makes both: the project app, where the user points at parts of it and files tickets (right-click, **New ticket about this**), and one self-contained page published as the artifact. What is entered lives in the artifact.

1. Scaffold with `--artifact` (Preact and a database only): `node <create-helenite>/bin.mjs "<vault>/Apps/<Name>" --template app-vite --artifact --design-system modern --name "<Name>"`.
2. Build the screens as usual. For every file of `src/data/` the screens import, keep a twin in `src/data-artifact/` with the same functions over `db.all`, `db.set`, `db.update` and `db.remove` (`src/artifact/db.js`): one collection for each table, one document for each row. Screens never tell the two apart. Keep joins and sums in plain code.
3. `npm run build && npm run build:artifact` writes `build/` and `artifact/index.html`.
4. Publish with the `claude-artifacts` tools: its `guide` first (the pages topic), then `publish_files` with `artifact/index.html` as `index.html`, then `declare_capabilities` with `{"db": {}}` (`read_declaration` first for the version). Check with `db_list` on each collection the screens use.
5. Put the artifact's `url` and `slug` in `src/artifact-link.js` and in `app.md`, run `npm run build`, and reload the app. It now says it is a copy and saves nothing.
6. **Bring data over** (when the user asks): `db_list` each collection, replace the app's rows with `app_db_write` (delete and insert, one call), and set `dataFrom` in `src/artifact-link.js` to today. No sync code.
7. **A change from a ticket:** edit the source, build both, republish the same artifact (the slug in `src/artifact-link.js`, with its `base_version`).

## Where the data is kept

You decide it with [storage.md](../helenite-apps/storage.md), and do not ask the user. The scaffold starts with a database, which is right for most apps. Add `--data notes` when the rule says notes or a service.

| `--data` | The starter |
| --- | --- |
| `db` (default) | `database: true`, `migrations/0001-start.sql`, `src/data/items.js` (all the SQL, with typed functions), `useData`, a list with a **+**, and `npm run check:db`. It asks for no notes |
| `notes` | `vault.read` in `app.md`, and a list of the ten notes edited last, with `useNotes` |

With a database: rename `items` to what the app keeps, in the migration and in `src/data/`, before the first open. Give each kind of record its own file in `src/data/`, never write SQL in a screen, and run `npm run check:db` after each change to either. Its first `npm install` is larger (a Postgres for the check, which is not part of the app).

## CSS framework and design system

Both are optional layers over the framework adapter: `--style tailwind` (Tailwind v4 utilities such as `bg-surface text-muted rounded-theme`, mapped to the project theme's variables; no preflight reset) and `--design-system modern` (`Button`, `Card`, `Badge`, `Input`, `Tabs`, `Stat`, `List`, `EmptyState`, `Stack`, `Row`, `Icon` imported from `./ds`; an icon button is `<Button size="icon" aria-label="Add"><Icon name="plus" /></Button>`, restyled by the `--ds-*` tokens). Default for a polished app: `--design-system modern`, plus `--style tailwind` when the user wants utility classes. `create-helenite --list` shows what is installed; a layer folder can also be passed by path. Both resolve to the theme's variables, so light/dark and the project theme still apply.

## Responsive by default

Every app root `.app` is a size container (`container-type: inline-size`), so layout answers the width of the tab, sidebar or embed the app sits in and rearranges live as it is resized. Use `.app-grid` (or the design system's `Grid`) for cards that reflow, and `@container app (max-width: 30rem) { ... }` (or Tailwind's `@md:` variants) for anything else. Never size layout from the window (`@media`, `100vw`); keep the `.app` root class.

When a narrow panel needs different parts, not only a restyle (a list instead of a table, a stack instead of two columns), draw for the width: `const [ref, format] = useFormat()` on the element whose width counts (`"narrow"` under 480px, `"medium"`, `"wide"` from 760px, or your own `useFormat({ list: 0, board: 640 })`); vanilla uses `const layout = watchFormat(el, draw); draw(layout.format)` (it calls back on changes only, so draw the first format yourself, and `layout.stop()` in the cleanup). Both come from `./helenite/`. Every screen must be usable from wide down to about 300px: check it before reporting.

A side panel shows the whole app, rearranged, with nothing taken away. When narrow needs a different layout there, branch on the pane: `watchPane(root, render)` from the UI kit gives `compact` (true in a side panel or under 400px), and `api.view.placement` follows a moved tab. Declare `placement: [tab, sidebar, embed]` unless the user asked for desktop only (`[tab]`) or mobile only (`[tab, sidebar]`, one centred column), and see `docs/dev/panes.md`.

## Widgets

A cut-down view is only ever a widget: a second, small view designed size by size (small, medium, large) for a side panel or a note, which opens the full app on a click. When you propose an app's sections and one holds a value worth a glance (a score, a count, the next event), propose widget sizes with it. Rules and recipe: [widgets.md](../helenite-plugin-creator/widgets.md).

## The layout

```
app.md, package.json, vite.config.mjs, vite.adapter.mjs, .gitignore (node_modules/, build/)
src/main.jsx            export default defineApp(App)
src/App.jsx             your components
src/helenite/core.js    framework-free createNotes(api): query, cache, refresh, update (shared, do not fork)
src/helenite/index.jsx  the adapter: defineApp, useApi, usePage, useNotes, useNote
src/helenite/db.jsx     useData (with a database)
src/data/<records>.js   the SQL and the functions the screens call (with a database)
migrations/0001-*.sql   the tables (with a database)
build/view.js, build/view.css   BUILD OUTPUT, git-ignored. Never edit; run the build.
```

Edit `src/` and `app.md`, then `app_reload` (it builds first); with `npm run watch` running, the host reloads the open app when `build/` changes. An app that reads notes narrows `vault.read` in `app.md` to the folders it needs, and adds `vault.write` only if it edits notes.

## Back and Forward (required)

Every app must work with the Back and Forward buttons at the top of its tab. The host cannot see an app's screens: a section, an opened item or a wizard step held only in `useState` leaves those buttons dead. As soon as there is more than one screen, hold it in the route:

```jsx
const [{ tab, item }, go] = useRoute({ tab: "recent", item: "" });
// <button onClick={() => go({ tab: "all" })}>All</button>   draw the screen from tab and item
```

Vanilla: `watchRoute({ tab: "recent" }, draw)` and `go({ tab: "all" })`. Both also take deep links, and work when the app is a page of a multi-page shell. Route values are short ids (letters, digits, `_ . : / -`, at most 10 keys): name a note by an id or an index, not by a path with spaces. Filters, sorting and expanded rows are not screens; `go(next, { replace: true })` updates the current step without adding one. A project made before `useRoute` existed: take `src/helenite/` from a freshly scaffolded app.

Never draw a Back button; report each screen with `api.view.page` (here, `go` from `useRoute`) and let the tab's Back and Forward walk it. A detail screen or a wizard step is a route, so the tab's Back returns; keep "Next" in a wizard and make its step bar clickable. `design-check` fails an app with a "Back" / "Back to …" button, a lone `chevron-left` / `arrow-left` icon button, or `history.back()`.

## Reading its database

`useData(read)` returns `{ data, loading, error, refresh }`: `const { data: games = [] } = useData(list)`, with `list` from `src/data/games.js`. It reads again after every change, from this view, another one or an agent, so nothing calls `refresh` after a save. Pass what the read depends on as the second argument: `useData((db) => byYear(db, year), [year])`. To write, call the function with the api's db: `const { db } = useApi(); await add(db, title)`, and show the message when it fails.

## Reading notes

`useNotes({ from, where, filter, sort, limit })` returns `{ notes, loading, error, refresh }`. Each note is `{ path, basename, mtime, fm }` (`fm` is the frontmatter).

- `from` is a glob or a list of globs; `where` is frontmatter equality and is sent to the host. `filter`, `sort`, `limit` run in the app.
- `useNote(path)` returns `{ note, body, loading, error, update(patch) }`. `update` patches frontmatter (`null` deletes a key) through `api.notes.update` and reloads every query.
- Data is not live: there is no project change event. Call `refresh()` (a Refresh button) or rely on the reload after `update`.
- Pure logic (dates, parsing, stats) goes in plain `.js` modules next to the components and is imported; keep components thin.

## Rules

- Style with the theme's CSS variables in `src/*.css` (bundled into `view.css`); reuse existing class names when matching an existing look. Never hard-code colours or `prefers-color-scheme` rules: the variables already switch with the project's light/dark and theme, and the frame's `color-scheme` follows the host. Use `--interactive-accent` for the app's brand colour.
- `@helenite/ui-kit` is imperative DOM and does not drop into JSX. Write small components that emit its class names, or mount a kit part into a `ref` in an effect.
- Page-style apps get `usePage()` (`go`, `params`, `onParams`, `onHide`, `setStatus`, `store`); it is null when mounted as an app. Deep links stay read-only (see helenite-apps).
- Open links with `api.workspace.openNote` / `openUrl`, never `<a href>` navigation (use a click handler that prevents default).
- Test components in jsdom like `plugins/core-build/test/app-vite.test.ts`: build, import `view.js`, mount into a div with a fake `api`.

## Adding a framework

A framework is an adapter folder `templates/app-vite/adapters/<name>/` with: `package.json` (its dependencies, merged into the app's), `vite.adapter.mjs` (default export with `entry` and the framework's transform options; the shared `vite.config.mjs` spreads it), `src/main.*` (`export default defineApp(Root)`), `src/helenite/index.*` exporting `defineApp(root)` and the data bindings in that framework's idiom, built on `core.js` (`createNotes(api).query(spec)` gives `{ get, subscribe, refresh }`). `defineApp` must return `mount(root, second)` where `second` is the api for an app and `{ api, go, params, ... }` for a page, and the mount must return a cleanup that removes everything it drew. Add a row to `FRAMEWORKS` in `plugins/core-build/test/app-vite.test.ts`; the same tests run against every adapter.

Adding a CSS framework or design system is the same idea: a layer folder (`templates/app-vite/styles/<name>/` or `design-systems/<name>/`) with `layer.json`, `files/` and optional `frameworks/<adapter>/`; see packages/create-helenite/README.md.

## Before telling the user it is done

Build, `app_open`, look at it with real data (`view_screenshot` target `helenite-app`), click each control, and check the empty state and an error state. With a database, add something, reload, and see that it is still there. The first open shows the permission prompt over the app until the user allows it; say so rather than approving it yourself. Visit each screen and confirm the tab's Back and Forward buttons walk them. Read `plugin_logs` with the app id (an empty list is "no errors"). Run the design-system check, `node <create-helenite>/vendor/scripts/design-check.mjs <app folder>` (in a helenite-extras checkout, `node scripts/design-check.mjs <app folder>`), and fix what it names. Report what you saw, the log result, the design check, the `check:size` result and, with a database, the `check:db` result.

## Code rules

Write modules, not one big file: no hand-written source file over 500 lines; split before it grows past that. Generated and built files, tests, fixtures, type declarations and vendored code are exempt. The one definition is `rules/code-rules.json` in helenite-extras (`extras/` in the app's repository), explained in `docs/dev/code-rules.md`. Edit `src/` (and the project's `app.md`), never the built `view.js` / `view.css` in the project. Before saying a change is done, run `npm run check:size` in a project made by `create-helenite` (it copies the rules and the checker in), or `node <create-helenite>/vendor/scripts/check-file-size.mjs <src folder>` for anything else (`scripts/check-file-size.mjs` in a helenite-extras checkout; `<create-helenite>` is as in Start above).
