# Project apps

A project app is a small app that lives in a project, as a folder of plain files: a manifest, ES modules and CSS. Helenite runs each view in a sandboxed frame and gives it a capability `api` for the project, storage, the network and the workspace, limited to what its manifest declares and the user approved. Use an app when you want a dashboard or tool inside a project that is safe to share; use a plugin when you need the whole Obsidian API.

Start from the template: `node packages/create-helenite/bin.mjs my-app --template app --name "My App"`. It writes `app.md`, `view.js`, `view.css` and `ui-kit.js`.

## The folder

```
<vault>/Apps/My App/
  app.md       manifest (frontmatter) and the app's own docs (body)
  view.js      export default async function mount(root, api) → cleanup function
  view.css     the view's CSS
  ui-kit.js    @helenite/ui-kit, bundled (from the template)
  jobs/*.js    background jobs, if any: export default async function run(api, { log, job })
```

Helenite finds every folder under `<vault>/Apps` with an `app.md` and watches it: adding an app, or saving a file in one, reloads it in open views. "Apps: Rescan apps" rescans by hand. A manifest error is reported for that folder and the others still load.

### More app folders

A project can load apps from other folders too, for example a repository mounted inside it. List them in `app-folders.json` in the project's config folder (`.helenite/`):

```json
{ "folders": ["extras/Apps"] }
```

Each listed folder is scanned the same way as `Apps/`: one level deep, every subfolder with an `app.md`. Nothing outside `Apps/` is scanned unless it is listed. The helenite repository lists `extras/Apps`, so the apps of helenite-extras show up there from the submodule, and the same folder is `Apps/` when helenite-extras is opened as a project on its own: no copies.

- A listed folder must be a vault-relative path whose real path (symlinks followed) is inside the project. An absolute path, one with `..` that climbs out, a hidden folder, or a link that leads outside the project is refused, with an error in the Apps pane.
- An app folder under `Apps/` or a listed folder may be a symlink, followed only when it resolves inside the project. Saving a file where a linked app really lives reloads it.
- Two apps with the same id: the one in `Apps/` (or in the folder listed first) loads, the other is reported as `duplicate app id <id>: … is skipped`.
- Approvals and secrets are filed per folder. An app from `Apps/` keeps `<vault>/<id>`; one from a listed folder is filed as `<vault>/<id>@<folder>`, so an app that takes the same id from another folder is asked again and never sees another app's keys. Per-app storage (`.helenite/apps/<id>`) is by id.
- The Apps pane tags an app from a listed folder with that folder, and "App info" shows its path. Embeds and deep links name the app by id, wherever it lives.
- The list is read on every scan: after editing it, run "Apps: Rescan apps" or reopen the Apps pane. Apps cannot change it (the config folder is never readable or writable by an app).

## app.md

```yaml
---
helenite-app: 1
id: my-app
name: My App
version: 0.1.0
description: What it does.
theme: inherit
views:
  - id: main
    title: My App
    icon: app-window
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
net: ["https://api.example.com"]
vault: { read: ["Projects/**"], write: ["Projects/Notes/**"] }
secrets: [{ name: EXAMPLE_TOKEN, hosts: ["https://api.example.com"], required: true }]
settings: { pageSize: { default: 20, label: Rows per page } }
---
# My App
What it does, for people reading the note.
```

| Key | Meaning |
| --- | --- |
| `helenite-app` | Must be `1`. |
| `id` | Lowercase letters, digits and hyphens, starting with a letter (`^[a-z][a-z0-9-]{1,40}$`). |
| `name`, `version`, `description` | Shown to the user. |
| `views` | At least one, each with an `id`, a `title` and an `icon`. `entry` (default `view.js`) and `style` are paths inside the app folder; `placement` is any of `tab`, `embed`, `sidebar`, `dock` (default `[tab]`). |
| `theme` | `inherit` (default) or `isolate`: whether the frame loads the user's theme and snippets ([themes.md](./themes.md#what-reaches-project-apps)). Anything else is an error. |
| `net` | Bare origins (`https://host:port`) the app may fetch from, matched exactly. |
| `embeds` | Exact `https` origins whose pages the app may show in an `<iframe>`, such as `["https://www.youtube-nocookie.com"]` ([Showing a web site](#showing-a-web-site)). No `http`, wildcard or path. |
| `vault.read`, `vault.write` | Globs of project paths the app may read and write. |
| `secrets` | Names in UPPER_SNAKE, each bound to `hosts` from `net`: the only places the value is ever sent. |
| `settings` | Values the app reads from `api.settings`, each with a `default` and a `label`. |
| `connectors`, `data` | Connector ids and data contract ids the app uses through `api.connectors.<id>` and `api.data`. |
| `agent` | `true` to start an agent session with `api.agent.ask`, and to draft text with `api.agent.complete`. |
| `pictures` | `true` to have pictures made with `api.agent.picture`. Apart from `agent`: a line of its own in the permission prompt, because it uses the limits of the user's Antigravity plan and sends it the words and pictures the app picks. |
| `inbox` | `{ kinds: [...] }`: the kinds of item the app may put in the user's inbox with `api.inbox`, each an id or `{ id, label, icon }` (a Lucide icon). The labels name the kinds in the Inbox's settings. |
| `database` | `true` for a SQLite database of the app's own, made from the numbered files in `migrations/` ([Database](#database)). Nothing to approve: it reaches only the app's own data. |
| `code` | `true` to run code the app builds while it runs: the frame also allows `blob:` modules ([Running code the app builds](#running-code-the-app-builds)). |
| `jobs` | [Background jobs](#background-jobs): `id`, `entry`, `every` (`30s`, `15m`, `2h`, `1d`), `timeout` (`120s` when left out). |
| `agentJobs` | Headless agent runs. Declared and shown in the permission prompt, but Helenite does not run them yet. |
| `trust` | Only `sandboxed` is supported. |
| `provides`, `uses` | Links to other apps in the project: files and code the app shares, and what it takes from others ([Links between apps](#links-between-apps)). |

### Links between apps

An app says what it shares with other apps (`provides`) and what it takes from them (`uses`). Helenite checks both.

```yaml
# Apps/Downloads/app.md
id: downloads
provides:
  files:
    setup:    { path: Sources/Download setup.json,    schema: contracts/setup.json,    write: shared }
    requests: { path: Sources/Download requests.json, schema: contracts/requests.json, write: shared }
  api:
    client:
      package: ./api
      net: [http://localhost:7878]
      secrets: [{ name: RADARR_API_KEY, hosts: [http://localhost:7878] }]
```

```yaml
# Apps/Media/app.md
id: media
provides:
  files:
    availability: { path: Sources/Availability.json, schema: contracts/availability.json, write: outside }
uses:
  files: [downloads.setup, downloads.requests]
  api: [downloads.client]
  opens: [downloads]
```

| Key | Meaning |
| --- | --- |
| `provides.files.<name>` | A project JSON file the app owns. `path` is vault-relative, ends in `.json`, with no glob and no `..`. `schema` is a JSON Schema file inside the app, in the same subset as agent-job schemas (`type`, `enum`, `const`, `properties`, `required`, `additionalProperties`, `items`, `minItems`, `maxItems`, `minimum`, `maximum`, `minLength`, `maxLength`, `pattern`, `anyOf`). `write` is `owner` (the default: only this app writes), `shared` (this app and every app that uses it) or `outside` (no app writes; a script does). |
| `provides.api.<name>` | A code package in the app's folder (`package`, a folder with a `package.json` that has a `name`), plus the `net` origins and `secrets` (same form as top-level `secrets`, bound to hosts in this `net`) it needs. |
| `uses.files`, `uses.api` | Contracts of other apps, named `<app>.<name>`. |
| `uses.opens` | App ids it may open with `api.workspace.openApp`. An app may always open itself. |
| `provides.calls.<name>` | A request other apps may send while both run ([Runtime calls](#runtime-calls)): a one-line `description` (the permission dialog shows "Can ask <App> to: <description>"), JSON Schema files for `args` and `result` (the same subset), and an optional `callers` list of the app ids allowed to call it. |
| `provides.service` | The script that answers the calls (required with `calls`), such as `build/service.js`. |
| `uses.calls` | Calls of other apps it may make, named `<app>.<name>`. |

Names match `^[a-z][a-z0-9-]*$`. What each link grants:

- A provider reads and writes its own files (only reads an `outside` one). It does not list them under `vault`.
- A consumer reads a used file, and writes it when the rule is `shared`.
- A used package's hosts join the consumer's `net`. Its secrets are stored once, with the provider: `api.net.fetch` fills them in for either app, and `api.secrets.prompt` from the consumer saves into the provider's store (the prompt is titled with the provider's name).
- A use whose provider is not installed is shown in the permission dialog and the Apps panel ("Needs"), but grants nothing.

Checks:

- **When apps load:** an app that provides a path another app already provides is not loaded (the error names both; `Apps/` is scanned first, then by folder name). Neither is an app whose schema is not JSON or uses another keyword, or whose `api` package has no named `package.json`.
- **Permissions:** the permission hash covers each use as it resolves (path, rule, a hash of the schema file, the package's hosts and secrets). So when a provider changes a contract, every app that uses it is asked again.
- **Writes:** every app write to a contracted file, the provider's too, is checked: first the rule (`denied`), then that it is JSON matching the schema (`invalid`, with the first five errors). `api.notes.update` on one is refused.
- **Calls:** each use of a call carries its description and the hashes of its schema files into the permission hash, so a changed call asks again.
- **Shared files use compare-and-set.** `api.vault.read(path, { version: true })` returns `{ text, version }` (`version` is `null` when the file is missing). Pass it back: `api.vault.write(path, text, { ifVersion })`. A write to a `shared` file without `ifVersion` is refused with `version-required`; one made after the file changed is refused with `conflict`, and the app reads again. `ifVersion: null` means "only if it does not exist yet".

### Runtime calls

Use `api` for pure logic that runs in the caller. Use `calls` for anything that talks to a service or changes something: the provider's own code answers, with the provider's own permissions, so the caller needs none of its hosts or keys.

```yaml
# Apps/Downloads/app.md
provides:
  calls:
    request: { description: Find a release and send it to Radarr or Sonarr, args: contracts/request-args.json, result: contracts/request-result.json }
  service: build/service.js
```

```js
// Downloads: src/service.js, built to build/service.js
export default function start(api) {
  api.calls.handle("request", async (args, { caller }) => {
    const r = await api.net.fetch({ url: "http://localhost:7878/api/v3/movie", method: "POST", headers: { "X-Api-Key": "{{secret:RADARR_API_KEY}}" }, body: JSON.stringify(args) });
    return { sent: r.status < 300 };
  });
}

// Media: uses: { calls: [downloads.request] }
const result = await api.apps.call("downloads", "request", { title: "Heat", year: 1995 });
```

- **Where it runs.** The service runs in a hidden, sandboxed window of its own: no network but `api.net.fetch`, no storage but `api.store`, and the provider's grant for everything. It starts on the first call and closes after two minutes without calls. An open tab of the provider does not answer calls. The entry's default export gets `api` and registers its handlers; a call to a name it did not register fails.
- **What Helenite checks, in main:** the caller declares the use and is granted; the provider is installed and granted; the caller is on `callers` when there is one; `args` match the schema before the service sees them, and the result matches before the caller sees it. Both are JSON, at most 1 MB each way, and a call has 30 seconds.
- **The handler knows who called:** `fn(args, { caller })`, so it can log or refuse.
- **Nesting:** a service may call other apps, at most 3 calls deep. A call back into an app already in the chain is refused, so two apps cannot loop.
- **Errors** reject with `err.code`: `not-granted`, `not-installed`, `invalid-args`, `invalid-result`, `timeout` or `failed` (the handler threw; its message is kept). The caller decides what to show.

**Packages are npm workspaces.** When any app provides `api`, Helenite makes sure the project's root `package.json` lists `Apps/*` and `Apps/*/api` under `workspaces` (it adds missing entries and never removes any), and the build runs one `npm install` at the project root. A consumer depends on the package by name with `"*"` (`"@vault/downloads-api": "*"`): npm has no `workspace:*`.

The parser is `packages/apps-runtime/src/manifest/parse.ts`, and `packages/apps-runtime/src/manifest/schema.json` is the JSON Schema. The first time an app opens, and whenever its permissions change (trust, `net`, `embeds`, `vault`, `secrets`, `connectors`, `data`, `agent`, `pictures`, `inbox` kinds, `code`, jobs, and the resolved `provides` / `uses`), Helenite asks the user to approve them. A denied app stays closed until the user reviews its permissions again.

### Background jobs

A job is code of the app that Helenite runs on a schedule, with no view of the app open.

```yaml
# Apps/Media/app.md
jobs:
  - { id: best-sound, entry: build/best-sound.js, every: 30s, timeout: 20s }
```

```js
// Media: src/best-sound.js, built to build/best-sound.js
export default async function run(api, { log, job }) {
  const last = await api.store.get("last");
  // …
  if (changed) log("picked", name);
}
```

- **When it runs.** While Helenite is open and has the project loaded, every `every`, counted from the end of the last run. The first run comes one interval after the project opened (or the app was approved), not at once, and a run missed while Helenite was closed is not made up for: a job with `every: 1d` runs only if Helenite stays open that long. A job without `every` does not run by itself.
- **Only when approved.** Nothing runs until the user approved the app's permissions, which list its jobs. A change to them (a new `every` is one) stops the jobs until the user approved it. Denying the app stops a run that is going.
- **One at a time.** A job never overlaps itself, and a project open in two windows runs it once. A run that passes its `timeout` is stopped, and the next one starts afresh.
- **Where it runs.** In a hidden, sandboxed window of its own, like a [service](#runtime-calls), with the app's `api`, permissions and `api.store`. There is no page to draw on, and none of the [opt-in permissions](#opt-in-permissions). `api.settings` is read again for each run, and `api.view.placement` is `job`. Calls made after the run ended are refused, so `await` everything.
- **Between runs.** A job that runs every 5 minutes or more often keeps its window, so module variables may still be there on the next run, or may not: keep what matters in `api.store`. Other jobs get a new window for each run.
- **New code.** A rebuild, a reload or a changed file is used from the next run on.
- **The log.** `log(...)` lines and errors go to the app's log (`plugin_logs` with the app's id), as `job <id>: …`. The same error is not repeated for an hour, and a run shows at most 20 lines. The lines of a run that fails the same way again are left out too.

## Where an app appears

- In a tab or sidebar: the command "Apps: Open app…".
- In a note: a fenced block whose language is `helenite-app`, followed by the app id:

  ````md
  ```helenite-app my-app
  ```
  ````

- In the Apps pane of the left sidebar ("Apps: Show apps").

## The view

```js
import { button, setBridge } from "./ui-kit.js";

export default async function mount(root, api) {
  setBridge(api);
  button(root, { text: "Refresh", onClick: () => load() });
  return () => { /* stop timers, close sockets */ };
}
```

Helenite imports `entry` as an ES module and calls its default export with `root` (the element to draw into) and `api`. Return a function to run when the view closes. A throw shows "<name> failed to start" in the view.

### The capability api

| Call | Needs |
| --- | --- |
| `api.vault.read(path, { version? })`, `api.vault.list(glob)` | a matching `vault.read` glob, or a used or provided file; `{ version: true }` returns `{ text, version }` |
| `api.vault.write(path, text, { ifVersion? })` | a matching `vault.write` glob, or a writable contracted file (checked against its rule and schema; `ifVersion` is required on `shared` files) |
| `api.notes.query({ from, where })` | `vault.read`; returns `[{ path, basename, frontmatter, mtime }]` |
| `api.notes.update(path, patch)` | `vault.write`; patches frontmatter (`null` deletes a key) |
| `api.store.get(key)`, `set`, `delete`, `all` | nothing: the app's own JSON store |
| `api.db.query(sql, params)` | `database: true` ([Database](#database)); the rows of one `select` |
| `api.db.run(sql, params)` | `database: true`; one `insert`, `update` or `delete`, resolves `{ changes }` |
| `api.db.batch([[sql, params], …])` | `database: true`; several statements as one transaction, all or none, resolves a result for each |
| `api.db.onChange(cb)` | `database: true`; `cb({ tables })` after every change, returns an unsubscribe |
| `api.db.id()`, `api.db.now()` | nothing: a new row's id, and the time now as text |
| `api.visitor()` | nothing: who has the app open, `{ email, owner }` ([Who has it open](#who-has-it-open)). An older Helenite lacks it: check `typeof api.visitor === "function"` |
| `api.net.fetch({ url, method, headers, body })` | the origin in `net`. Runs in the main process, so CORS does not apply. `{{secret:NAME}}` in the url, a header or a string body is filled in for the secret's hosts. Resolves `{ status, headers, text, json }`; add `as: "bytes"` for the body as a `Uint8Array` (up to 10 MB, code `too-large`; a status of 400 or more always rejects; not in a published app). |
| `api.secrets.status()`, `api.secrets.prompt(name)`, `api.secrets.import(name)` | a declared secret; `import` also needs its `from`, the keychain item it copies (`false` when there is no such item). There is no way to read a secret's value. |
| `api.secrets.signIn(name)` | a declared secret with `https://login.salesforce.com` in its `hosts` (and so in `net`), and only from a view; any other secret, a job or a service is refused with `denied`, and a published app never has it. Opens Salesforce's sign-in (the only one there is) in the system browser and stores the refresh token in the secret; the app never sees it. The OAuth client id is the app's `salesforceClientId` setting, else Helenite's own. Resolves `true` when saved; `false` when cancelled, after 5 minutes, or when a newer sign-in replaced it (one at a time; closing the browser tab is not noticed). Rejects with `failed` and a message to show when the browser did not open, port 2576 is in use, or Salesforce answered with an error or sent no refresh token, and with `unavailable` where there is no browser to open. Unless it is `true` the secret is unchanged. Then use the token as `{{secret:NAME}}` in `api.net.fetch`, for example with `grant_type=refresh_token`. An older Helenite lacks it: check `typeof api.secrets.signIn === "function"`. |
| `api.workspace.openNote(path, { newTab, background })` | `vault.read`. `newTab` opens a focused new tab; with `background: true` the tab opens behind the current one. |
| `api.workspace.openUrl(url)` | nothing (`http` and `https` links only) |
| `api.workspace.reveal(path)` | `vault.read` for the path, and a click. Shows the file or folder in Finder; `denied` from a job or service, `not-found` when nothing is there |
| `api.workspace.openApp(id, { params })` | `id` in `uses.opens`, or the app's own id; `params` open the app's view on a page (see Pages and deep links). Online it can fail: [Opening another app online](#opening-another-app-online) |
| `api.workspace.openListing(kind, id)` | nothing but a click. Opens Community plugins on an item of the registry: `kind` is `"plugin"`, `"theme"` or `"app"`, `id` the entry's id. It only opens the window: the user installs from there. Resolves `true` when it opened and `false` when it cannot (Community plugins is off); `denied` without a click. An older Helenite, a published app and a website lack it: check `typeof api.workspace.openListing === "function"` before showing a button |
| `api.apps.call(app, name, args)` | `<app>.<name>` in `uses.calls` (see [Runtime calls](#runtime-calls)) |
| `api.calls.handle(name, fn)` | only in the app's service: a name in its own `provides.calls` |
| `api.connectors.<id>.<method>(...)` | the id in `connectors` |
| `api.data.list(contract)`, `api.data.act(contract, action, record)` | the contract in `data` |
| `api.ui.modal(spec)`, `api.ui.menu(spec)`, `api.ui.notice(text, { kind?, timeoutMs? })` | nothing: drawn by the host (see the UI kit below, which builds these specs) |
| `api.ui.icons(names)` | nothing: up to 100 Lucide names in; `{ name: [[tag, attrs], …] }` out, the shapes of a 24x24 stroked icon, with unknown names left out (the UI kit draws them for you) |
| `api.ui.copy(text)`, `api.ui.copy({ png })` | nothing: the host writes the clipboard (a frame has none), on a click (at most 10 in 10 seconds): up to 200,000 characters of text, or a PNG image's bytes (a `Uint8Array` or an `ArrayBuffer`, up to 10 MB), such as `new Uint8Array(await blob.arrayBuffer())` from `canvas.toBlob`. Anything else is refused with `invalid-spec`. An older Helenite takes text only, and copies an image as the text `[object Object]`. The kit's `copyText(text)` copies text and says "Copied"; pair it with the `copy` standard action |
| `api.ui.print({ svg, widthMm? })` | nothing: the user confirms in the system print dialog. The SVG (up to 1 MB, with its `xmlns`) is drawn as an image, so no script in it runs, centred on a blank page, `widthMm` wide (default 100). Resolves `true` once the dialog has closed, `false` if cancelled. |
| `api.ui.saveFile({ name, data, encoding })` | nothing: the system save dialog, with `name` (a file name, no folders) filled in; the host writes `data` (`encoding` is `"utf8"` or `"base64"`, up to 10 MB) where the user chose. Resolves `{ saved }`; the app never learns the path. A frame cannot print or download by itself, and `api.vault.write` takes text only, so this is how an app hands out a PNG. One dialog at a time per app (`dialog-open`), at most 5 in 10 seconds (`dialog-rate`); a bad argument is refused with `invalid-spec`. An older Helenite has neither call: check that `api.ui.saveFile` exists before showing a button. |
| `api.ui.overlay(on)` | nothing: lifts the frame over the whole window, below a host strip (see below) |
| `api.agent.ask(text, { hidden?, model? })` | `agent: true`; starts a new agent session with the text as its first prompt and resolves `true` once it started. `hidden: true` gives it no tab, and `model` runs it on Claude Code with that model ([A session with no tab, or on a model you pick](#a-session-with-no-tab-or-on-a-model-you-pick)) |
| `api.agent.complete(prompt, { model?, effort? })` | `agent: true`; resolves the model's reply text. A one-shot call in the main process through the Claude Code signed in on this computer (no API key): no tools, no MCP servers, no saved session. `model` is `sonnet` (the default), `opus`, `haiku` or `fable`; `effort` is `low`, `medium`, `high`, `xhigh` or `max` (left out, the CLI's default). Any other value is refused with `bad-request`; at most two run at once per app (`busy`); without Claude Code installed it fails with `unavailable`. |
| `api.agent.picture(description, { saveTo? })` | `pictures: true`, and only from a view; resolves `{ bytes, type, saved }`, one square picture made on the user's Antigravity plan ([Making a picture](#making-a-picture)) |
| `api.inbox.set(items)` | `inbox: { kinds }`; replaces the app's own items in the user's inbox (publisher `app:<id>`): `[{ id, kind, title, sub?, tone?, toneLabel?, tag?, created?, params? }]`, at most 200. An item whose `kind` is not declared is refused (`undeclared-kind`); an app cannot set another publisher's items. They are kept until it sets them again or the app is gone. Open in the inbox comes back to the app through `api.view.onNavigate` with the item's `params`. |
| `api.inbox.list()`, `api.inbox.open(id)`, `api.inbox.onChange(cb)` | `inbox: { kinds }`; `list()` gives only the app's own items and the questions of sessions it started; `open(id)` opens one (a question in the answer dialog); `onChange(cb)` returns an unsubscribe. |
| `api.workspace.openInbox()` | `inbox: { kinds }`; opens the Inbox view cut down to this app's items (no other filter). |
| `api.settings`, `api.app`, `api.view` | nothing: read-only values. `api.view` is `{ id, placement, params, onNavigate, onPlacement }`: `params` is a frozen `{}` or string map, `onNavigate(cb)` returns an unsubscribe (see Pages and deep links); `placement` follows the tab when it is moved to another pane, and `onPlacement(cb)` says so (see [panes.md](./panes.md#project-apps)). Typed in `packages/apps-runtime/src/sandbox/api.d.ts`. |

Every call is a message to the host, checked against the manifest in the main process. A refused call rejects with an error. The frame-side api is `packages/apps-runtime/src/sandbox/api.js`, and the checks are in `packages/apps-runtime/src/main/broker.ts`.

### Database

An app that keeps records of its own (books, orders, runs) gives them a database. Say so in `app.md` and add a first migration; the database is there when the app first opens, with nothing to install and no question to the user.

```yaml
database: true
```

```sql
-- migrations/0001-start.sql
create table books (
  id text primary key not null,
  title text not null,
  pages bigint,
  updated_at text not null
);
```

```js
const { db } = api;
await db.run("insert into books (id, title, updated_at) values (?, ?, ?)", [db.id(), "Dune", db.now()]);
const books = await db.query("select id, title from books where title like ? order by title", ["%dune%"]);
const off = db.onChange(({ tables }) => draw()); // call off() when the view closes
```

What belongs in the database, in notes, in `api.store` or in a file is one rule, which the agents follow too: [Where an app keeps its data](../../packages/helenite-cc/skills/helenite-apps/storage.md). Keep all the SQL in `src/data/`, one file for each kind of record, so that screens never hold any. `create-helenite --template app-vite` starts that way.

`api.db` works the same in views, jobs and services. `onChange` also fires in the view that wrote. `tables` is `null` when the change came from a script, an import or an older copy, so draw everything then. Values are text, finite numbers, `true` and `false` (kept as 1 and 0) and `null`. One answer holds at most 10,000 rows or 10 MB, and a call that runs for 10 seconds is stopped with nothing changed.

A call that fails rejects with `err.code`: `not-declared`, `not-portable` (SQL that would not move; the message says what to write), `bad-request`, `constraint`, `busy`, `timeout`, `too-large`, `over-limit` (the plan at Helenite is full), `migration-failed`, or `unavailable`. `err.message` is a sentence to show.

#### Online

At a Helenite address `api.db` is the same: the same calls, codes and tables, for everyone who may open the app. An app needs no change and no new code for it. One made before this only has to be put online again, which gives its page the new web shim. A page anywhere else has no database: every call there rejects with `unavailable`.

- **Rows come fresh from the database.** Nothing is kept in the browser, and nothing waits to be saved later.
- **What others change** arrives through `onChange` within about 15 seconds while the page is in front, and when someone comes back to it. `tables` can name a few tables too many. It is `null` after a time without a connection.
- **No connection:** Helenite shows a strip above the app, and takes it away by itself. What the app drew stays on screen. A change is refused at once with `unavailable` and "Nothing was saved", so keep what was typed and show `err.message`. The same strip says when someone is signed out, no longer let in, or when the data was moved.
- **An answer that got lost:** `unavailable`, and the message says that the change may have been saved or not. Do not send it again by yourself.
- **Being moved** is `busy`, and a full plan is `over-limit`.

While the strip shows, the app scrolls below it. Give the app's own header `position: sticky`, not `fixed`: a fixed one lies over the strip.

#### Who has it open

`await api.visitor()` answers `{ email, owner }`, always, so there is no missing answer to check for. Use it to show who added what. It is no lock: everyone who may open the app can change all of its data.

| Where | `email` | `owner` |
|---|---|---|
| Online, signed in | the visitor's; `null` when it is not known, such as after an invite link | whether the app is theirs |
| Online with nobody signed in, or a page that is not at a Helenite address | `null` | `false` |
| In the Mac app | the Helenite account's; `null` without one | `true`; `false` for a database someone else gave a code for |

#### The SQL to write

The same SQL runs on SQLite, Cloudflare D1 and Postgres, so that an app can move to a hosted database later without being rewritten: the Deploy plugin does it ([how](app-database-hosts.md)). Helenite refuses the rest and says what to use.

- **Columns** are `text`, `bigint` or `double precision`. A date is UTC text from `db.now()`, yes or no is `bigint` 0 or 1, and JSON is text the app reads.
- **Every table** has `id text primary key not null` (made with `db.id()`, never counted up) and `updated_at text not null`. An `update` that does not set `updated_at` is refused.
- **Values** always go in as `?`, never joined into the SQL. One statement in each call.
- **Names** are `lower_snake`, without quotes. Give an expression a name: `count(*) as total`.
- **Insert or update** is `insert … on conflict (id) do update set title = excluded.title, updated_at = excluded.updated_at`.
- **Functions:** `count`, `sum`, `avg`, `min`, `max`, `coalesce`, `nullif`, `lower`, `upper`, `length`, `abs`, `trim`, `ltrim`, `rtrim`, `replace`, `substr`, `row_number`, `rank`, `dense_rank`, `lag`, `lead`. Do dates, rounding and JSON in the app.
- **Not available:** triggers, views, full-text search and `pragma`.

#### Migrations

A change to the tables is a new file with the next number: `migrations/0002-ratings.sql`. Each file runs once, in order, and whole or not at all. A copy of the database is made before it runs. When one fails, the data stays as it was, and the app shows the file, the reason, **Try again** and **Fix with agent**.

Never edit a file that has run where there is data: Helenite refuses it. While every table is still empty you may, and the database is made again from the files.

#### Where it is, copies and moving it

The database is `.helenite/apps/<id>/db.nosync/app.db`, with its copies in `db-backups/` beside it: the last 10 made before a migration and the last 7 daily ones. Git, iCloud and Dropbox leave the live file alone. Google Drive and OneDrive cannot be told to, so App info warns about them.

App info (right-click the app in Apps) shows the size, the tables and the last copy. It exports and imports the data, goes back to a copy and shows the file in Finder. An export is text, one JSON object a line: first the app, its migration number and its tables, then every row as `{ "table": "books", "row": { … } }`.

An agent looks at the data with `app_db_read` and changes it with `app_db_write`, which shows the user the exact statements to allow or deny.

#### From a script

A script outside Helenite, such as a Python job, may open the file while the app is in use. Keep to these rules:

- Open it with `mode=rw`, so that a wrong path is an error and not a new, empty database.
- Wait up to 10 seconds for a lock, and keep each transaction short: fetch from the network first, then write.
- Set `updated_at` on every row you write, and use text ids.
- Never create or change tables: that is what the app's migrations are for.

```python
import sqlite3, uuid
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

path = Path("/path/to/project/.helenite/apps/reading-list/db.nosync/app.db")
now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")

with closing(sqlite3.connect(f"{path.as_uri()}?mode=rw", uri=True, timeout=10)) as db:
    db.execute("pragma foreign_keys = on")
    with db:  # one transaction: all of it, or none
        db.execute("insert into books (id, title, updated_at) values (?, ?, ?)", (str(uuid.uuid4()), "Dune", now))
```

An open view hears of the write within about a second.

### A session with no tab, or on a model you pick

`api.agent.ask(text)` opens the session's tab in front of the user, on the harness and model new sessions use. For work the user need not watch:

```js
await api.agent.ask("Compare the waiting pictures with the book", { hidden: true, model: "sonnet" });
```

- **`hidden: true`**: no tab opens. The session is listed in Sessions, tagged hidden, where the user can open or end it. When it is done, it ends by the user's **Close finished sessions** setting: after 1 hour or 1 day, and after 1 day when that is Never.
- **`model`**: one of `api.agent.askModels` (`fable`, `opus`, `sonnet`, `haiku`). The session then runs on Claude Code, also when the user's default harness is another. Leave it out for the user's own default, and offer that as the first choice.
- **When it needs the user**: a permission or a question waits in the Inbox under Apps, with the app's name. Nobody may answer it, so show the work as failed after a while.
- **Limits**: at most three hidden sessions of one app are at work at once; a fourth is refused with `busy`. Any other option value is refused with `bad-request`. When the session cannot start, the call rejects with a message to show.
- **An older Helenite** has no `api.agent.askModels` and ignores the options: the session opens in a tab, on the user's default. Do not draw a model choice there.

### Making a picture

`api.agent.picture(description, { saveTo, images })` has the Antigravity CLI (`agy`) signed in on this computer make one square picture, with no agent session. It needs `pictures: true` in `app.md`.

```js
const { bytes, type, saved } = await api.agent.picture("A red lighthouse at dusk, watercolour", { saveTo: "Art/lighthouse.jpg" });
img.src = URL.createObjectURL(new Blob([bytes], { type }));
```

- **The description** is text of at most 20,000 characters. The agent that reads it has the picture tool and nothing else. A picture made with any file the app did not give in `images`, such as one the description names, is withheld (`failed`).
- **`saveTo`** is a path inside `vault.write` ending in `.jpg`, `.jpeg`, `.png` or `.webp`. The picture is written there, replacing what is there, even when the view has closed meanwhile: look for the file when the app opens again. It is not converted, so go by `type` (`image/jpeg`, `image/png` or `image/webp`) and not by the extension. `saved` is `true` once it was written; when writing fails you still get the picture, with `saved: false`.
- **`images`** is a list of project paths inside `vault.read`: pictures to copy people and items from. Each must be a PNG, JPEG or WebP by its content, at most 10 MB. Everything is checked before the run, and Antigravity gets copies with plain names, never a project path. Say in the description what to take from which ("the woman in the first picture"). See [Copying from earlier pictures](#copying-from-earlier-pictures).
- **It takes a while**, usually under a minute and at most 4 minutes, and is never tried again by itself. Quitting Helenite ends it. The conversation stays in the user's Antigravity history.

| `err.code` | When |
| --- | --- |
| `denied` | No `pictures: true`, not approved, `saveTo` outside `vault.write`, one of `images` outside `vault.read`, or called from a job or a service |
| `bad-request` | An empty or too long description, an unknown option, another extension, more `images` than `pictureImages`, or one that is missing or not a picture |
| `too-large` | One of `images` is over 10 MB |
| `busy` | The app already has two pictures being made |
| `unavailable` | Antigravity is not installed, or the user's harness settings do not allow it in this project |
| `timeout` | No picture within 4 minutes |
| `failed` | No picture was made; the message has Antigravity's own words, such as a reached limit |

#### Copying from earlier pictures

`api.agent.pictureImages` is how many `images` one call takes: 3, Antigravity's own limit. Check it first. It is missing in an older Helenite, which ignores `images` without an error and draws from the words only.

```js
const images = ["Art/ada.png", "Art/umbrella.png"].slice(0, api.agent.pictureImages ?? 0);
const made = await api.agent.picture("The woman in the first picture under the umbrella in the second", { images });
if (images.length && made.images < images.length) api.notify(`Only ${made.images} of ${images.length} pictures were used`);
```

The result has `images`, how many of the given pictures were used, only when the call gave some. It can be fewer than were given, or 0: you still get the picture, because it has already used some of the plan's limit.

## A design per pane

An app can be opened in, or moved to, a tab, a side panel, the bottom dock or a note. `paneContext` and `watchPane` from the UI kit say which, `api.view.placement` and `<html data-placement>` carry it, and [panes.md](./panes.md) has the patterns. An app is reactive by default (the whole app in any pane); a small view for a side panel or a note is a [widget](./panes.md#widgets).

## Pages and deep links

**Back and Forward are required.** Every app must work with the Back and Forward buttons at the top of its tab. An app's screens are invisible to the host until the app reports them: call `api.view.page(params, { replace: true })` for the screen shown on load, `api.view.page(params)` on every change of screen, and draw what `api.view.onNavigate` hands back. The `app-pages` shell does this for its pages (move within a page with `ctx.go(ctx.id, params)`), and the `app-vite` template does it through `useRoute` (Preact) or `watchRoute` and `go` (vanilla).

**Never draw a Back button.** Report each screen with `api.view.page` and let the tab's Back and Forward walk it. An opened item, a detail screen or a wizard step is a route of its own, so the tab's Back returns to the list or the step before; there is no `ctx.back()`. `design-check` fails an app that draws a button whose text is "Back" or starts "Back to", an icon-only `chevron-left` or `arrow-left` button (a pager's "Previous …" tooltip is fine), or calls `history.back()` or `router.back()`.

One app can have many pages. The host gives a view string params, and the app decides what they mean (the usual one is `page`).

- `api.view.params`: the params this view was opened with, a frozen object, `{}` when there are none. Read it once at mount.
- `api.view.onNavigate(cb)`: `cb(params)` runs when the host hands this already-open view new params (a second `openApp(id, { params })`, a click on a link to the same app). It returns an unsubscribe; call it in the cleanup.
- `api.workspace.openApp(id, { params })`: open an app, or move an open one, to `params`, e.g. `openApp("media", { params: { page: "tv", id: "abc" } })`.
- In a note, the fence carries them after the id or as lines in the body (the body wins):

  ````md
  ```helenite-app media page=tv id=abc
  ```
  ````

  Keys are a letter then up to 40 letters, digits, `_` and `-`; values are 1 to 200 characters of `[\w.:/-]`; at most 10 params. `view` and `height` are the embed's own options and never params. Anything that does not fit is dropped, not an error (`packages/apps-runtime/src/host/embed.ts`).

A deep link is a request from whoever wrote the note or called `openApp`, so an app must treat params as read-only input: open a page, focus or highlight an item, never change a service or the project because of them.

Every `openApp(id, { params })` on an open tab is forwarded to the app, even with the same params as last time (the user may have navigated inside the app since); a call without `params` only reveals the tab. The tab does not remember the params: after the frame has them they are dropped from its saved state, so a restored tab reopens on the page the app itself remembers (the shell keeps it per placement as `shell:last:<placement>`; embeds do not touch it).

### Opening another app online

At a Helenite address `openApp` goes to the other app in the same tab, so the browser's Back returns. It works from an app served from your computer and from one Helenite hosts, to either kind. The rules are the desktop's: the app itself, and the ids in `uses.opens`, of the same project. It resolves `true`, or rejects with a `code`:

| `err.code` | When |
| --- | --- |
| `not-online` | The other app is not online at this address, or this visitor may not open it. `err.message` says "It is not online at this address." |
| `denied` | The id is not in `uses.opens` |

Helenite shows nothing itself, so catch it and say so:

```js
try {
	await api.workspace.openApp("media");
} catch (e) {
	api.ui.notice(`Could not open Media: ${e.message}`);
}
```

The other app is looked up each time, so one put online later is found without publishing this one again. A hosted app published before this existed needs **Publish changes** once, to open others and to be found by them.

### Many calls online

An app served from your computer reads files with `api.vault.readBytes` online too, as on the desktop, for the paths in its `vault.read`. A hosted app cannot (`unavailable`): only its notes are copied. The page sends at most 8 calls at a time, 6 of them `readBytes`, and the rest wait their turn, so an app may ask for 40 pictures at once. Two more codes exist online: `offline` when the computer cannot be reached, and `busy` when there were too many requests for over a minute.

Navigating hides a page's pane; it does not unmount it. A page that opens anything outside its pane (a modal on `document.body`, the overlay) closes it in `ctx.onHide(cb)`, which the shell calls when another page is shown (it returns an unsubscribe, like `ctx.onParams`). Media's release picker does this in `core/modal.js`.

The multi-page shell (a nav bar, one pane per page kept alive, an error pane with Retry, a router) is `--template app-pages`: `node packages/create-helenite/bin.mjs my-app --template app-pages`. It copies `router.js` and `shell.js` from `templates/movie-tv/Apps/Media`, the worked example with four pages. The agent skill `helenite-apps` has the rules for building one.

## Authoring with a framework (spike)

`--template app-vite` writes a Vite + Preact source tree (`--framework vanilla` writes the same without one) that builds into the plain `view.js` and `view.css` the frame loads, so nothing above changes. It starts with a [database](#database) and a list you can add to: components read it with `useData(list)`, the SQL is in `src/data/`, and `npm run check:db` runs the migrations and every statement on SQLite and Postgres. With `--data notes` it starts from notes, read with `useNotes({ from, where })` instead of calling `api.notes.query` by hand. The framework is an adapter folder, so another one is added without touching the data layer. Comparison and numbers: `docs/superpowers/specs/2026-11-19-vite-apps-spike.md`. A worked example with several pages, the UI kit drawn from Preact, settings for every folder and field, and unit tests of its pure helpers is the Work Home app: its source is `templates/work-home/setup/home-app`, built into `templates/work-home/Apps/Home` ([its README](../../templates/work-home/README.md)).

## The UI kit

`@helenite/ui-kit` gives apps the design-system parts. A frame cannot resolve package names, so the built app carries the kit. An app built with Vite (`app-vite`, `app-docs`, `app-site`) depends on the npm package `@helenite/ui-kit` and its build bundles it into `view.js`; `npm update @helenite/ui @helenite/ui-kit` takes a newer one. An app with no build step (`app`, `app-pages`) imports a bundled copy by relative path: the template's `ui-kit.js`, made by create-helenite from `packages/ui-kit`.

- **The parts that draw into the page** are the same functions as `ui.*` in plugins, with the same `(parent, options)` signatures: `button`, `segmented`, `table`, `emptyState`, `errorState`, `loadingState`, `badge`, `statusDot`, `statusText`, `countBadge`, `chip`, `avatar`, `swatch`, `qrCode`, `pickerGrid`, `field`, `textInput`, `searchInput`, `slider`, `toggle`, `dropdown`, `tabs`, `toolbar`, `callout`, `card`, `disclosure`, `checkList`, `choiceList`, `listRow`, `listGroup`, `linkCard`, `pictureChoice`, `clip`, `clipNow`, `toc`, `composer`, `keyValue`, `codeBlock`, `meter`, `barChart`, `thread`, `threadText`, `board`. Every frame loads the design-system stylesheet, so they need no CSS from the app.
- **Posters, scores, calendars and big dialogs** are `mediaGrid` and `mediaCard`, `figures`, `rating`, `statTiles`, `sectionHeading`, `monthGrid` and the kit's `frameDialog`, all styled by the design system, so an app needs no CSS for them. The movie-tv template's Media app is the worked example.
- **The kit's own parts** (`cardGrid`, `posterRow`, `picker`, `calendarStrip`) need `packages/ui-kit/src/ui-kit.css`: copy it into the app and `@import` it from `view.css`.
- **Icons**: any Lucide name works (`icon: "terminal"`, or `renderIcon(el, "file-text")`). A frame has no Obsidian icon set, so the kit carries the standard action icons and a few more, which draw at once, and asks the host for any other name (`api.ui.icons`), which draws a moment later: call `setBridge(api)`. A name the host does not know only sets `data-icon`. An app made before this gets it by taking a new `ui-kit.js` (or, built with Vite, by `npm update`). `setIconRenderer` replaces the renderer.
- **Overlays** go through the host: call `setBridge(api)` first, or they throw. `confirm`, `prompt`, `choose`, `form`, `menu` (and a `listRow`'s `menu`) and `notice` send a declarative spec to the host, which draws the modal or menu over the whole window with the same dialog and menu plugins use, and sends back the answer. `notice` honours `kind` and `timeoutMs`. `prompt` has no `validate`, because a callback cannot cross the bridge.
  - Every app modal is labelled by the host with the app's icon, name and id ("From Downloadrr · downloadrr"). The app cannot style or place it: the spec carries only text, fields and action labels, and only `width: "wide"` changes its size.
  - The host checks every spec: a title up to 120 characters, up to 20 body blocks, 20 fields and 3 actions besides Cancel, and up to 200 menu items, ids made of letters, digits and `_ . : -`. A bad spec rejects with `invalid-spec`. A field with `secret` rejects with `secret-field`: ask for a secret only with `promptSecret(name)` (`api.secrets.prompt`), whose dialog only the host draws.
  - One modal per frame at a time: a second `modal` while one is open rejects with `modal-open`, and more than 5 in 10 seconds rejects with `modal-rate`. A new menu replaces an open one, and opens over the app's own frame (`at` is kept inside it). A preset `select`, `choice` or `multi` value that is not one of the options is dropped. When the view closes, an open modal or menu closes and resolves as dismissed.

### The full-window lift

`api.ui.overlay(true)` lifts the view's frame over the whole window, for an app that draws its own modal (such as an embed's); `api.ui.overlay(false)` puts it back. It predates host modals: prefer `api.ui.modal` (the kit's `confirm`, `form` and the rest), which the host draws and labels for you.

A lifted frame can draw anything, so the host keeps it from passing for Helenite. It draws its own 32px strip across the top of the window, "From <app name> · <app id>" with the app's icon, and the frame starts below it. The strip is in the host page, outside the frame, so the app cannot cover, hide or restyle it. It goes when the frame is put back or the view closes.

The kit's reference is `packages/ui-kit/README.md`, and the parts are in [docs/design-system/README.md](../design-system/README.md#project-apps).

## The sandbox

Each view runs in an `<iframe sandbox="allow-scripts allow-forms">` with an opaque origin, under a content security policy set for that app (an app the user [allowed something](#opt-in-permissions), or one that [shows a web site](#showing-a-web-site), runs on its own origin instead):

- Scripts load only from the app's own folder and Helenite's frame host (no inline scripts, no `eval`); styles likewise, plus inline styles. `code: true` adds `blob:` modules ([below](#running-code-the-app-builds)).
- No network from the frame (`connect-src 'none'`): `fetch`, XHR and WebSockets are blocked. Use `api.net.fetch`.
- `<form onsubmit>` runs, but no form is ever sent (`form-action 'none'`). No plugins (`object-src`), and no nested frames except pages of the sites in [`embeds`](#showing-a-web-site).
- Images, audio and video only from `data:`, `blob:` and the origins in `net`. Fonts only from `data:` and the app's own folder.
- [Web workers](#fonts-and-web-workers) from the app's own files and `blob:`. A worker has the frame's limits: no network, no `eval`.
- No Node, no `require`, no access to the host page's DOM, no popups, and no `localStorage`. Use `api.store`.
- A blocked call (`alert`, `confirm`, `prompt`, `print`, `<a download>`, `window.open` of anything but a web link, or an [opt-in permission](#opt-in-permissions) the app does not list) shows the user a notice saying so.

The policy is built in `packages/apps-runtime/src/host/frame.ts`. Background jobs run in a hidden frame with the same api and the same limits.

### What works, and what to use

| Need | Use |
|---|---|
| Open or import a file | `<input type="file">`, then `file.text()` / `file.arrayBuffer()` |
| Drop or paste a file | the `drop` and `paste` events |
| Confirm, prompt, form, menu | `api.ui.modal`, `api.ui.menu`, or the UI kit's `confirm` / `prompt` / `choose` / `form` |
| Print, save a file | `api.ui.print`, `api.ui.saveFile` |
| Tell the user something while they are in another program | `api.ui.systemNotification` (the `notifications` permission) |
| Copy text or a PNG image, open a link | `api.ui.copy`, any `<a href="https://…">`, `window.open(webLink)` on a click, `api.workspace.openUrl` |
| Images, PDFs and other binary files in the project | `api.vault.readBytes(path)` / `writeBytes(path, bytes, { ifVersion })`, up to 10 MB, inside the app's `vault` globs |
| Images, PDFs and other binary downloads | `api.net.fetch({ url, as: "bytes" })` resolves a `Uint8Array`, up to 10 MB |
| Storage | `api.store` |
| Your own font files | `@font-face { src: url("./fonts/mine.woff2") }` ([below](#fonts-and-web-workers)) |
| Work off the main thread | `new Worker("./worker.js")` ([below](#fonts-and-web-workers)) |
| Crypto, canvas, Web Audio | as on any web page |

Not there yet: showing a file in Finder, the user's location, and USB, serial, Bluetooth and HID devices.

### Showing a web site

An app can show pages of a site it names, such as YouTube's player:

```yaml
embeds: ["https://www.youtube-nocookie.com"]
```

```js
const player = document.createElement("iframe");
player.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
player.allow = "autoplay; fullscreen; encrypted-media";
dialog.append(player); // player.remove() stops the video
```

- **Which sites:** each entry is an exact `https` origin, as the browser writes it: lowercase, no path, no trailing `/`, no `*`. Every other site stays blocked, and a page cannot move its frame to one.
- **The user approves them** with the app's other permissions, on the line "Show web pages from". Adding a site asks again. Allowing a site is as much trust as `net`: the app can pass it data in the page's address.
- **What the page can do:** start a video by itself and go full screen. It cannot open windows, replace Helenite's page or reach the app's `api`. So a link such as "Watch on YouTube" does nothing: offer your own with `api.workspace.openUrl`.
- **What the site sees:** `https://helenite.app/` as the page that shows it (the `Referer` of the frame's request). YouTube refuses to play without one. It never sees the app, project or notes.
- **The app itself** then runs on its own origin, so `localStorage` works in it. Its own `requestFullscreen` still needs the `fullscreen` permission.
- Embedded sites work in views only, not in jobs, services or [published apps](./publishing.md).

### Fonts and web workers

A font file (`.woff2`, `.woff`, `.ttf`, `.otf`) in the app's folder loads from a relative `url()` in the app's stylesheet. A Vite build puts it inside `view.css` instead, which works too.

A worker is a script file in the app's folder:

```js
const worker = new Worker("./worker.js"); // or new Worker("./worker.js", { type: "module" })
```

A relative address means the app's own folder. In a Vite app, `new Worker(new URL("./worker.js", import.meta.url), { type: "module" })` and `import W from "./worker.js?worker"` both work: Vite writes the worker to `build/assets/`.

- A worker has the frame's limits and no `api`: send it what it needs with `postMessage`, and make `api` calls in the view.
- `new Worker` starts your file through a small `blob:` script, so inside the worker `self.location` is that `blob:` address. Use `import.meta.url` (module workers) to find files beside it. Use `Worker`, not `SharedWorker`.
- A background service cannot start workers.

### Opt-in permissions

An app lists what it may ask for in `app.md`; the user is asked the first time it uses it, and can allow it for this app, once, or for every app, or block it. They change it later in the app's info window, or under Settings, Apps. Embeds never ask, and background jobs get none of these.

```yaml
permissions: [camera, microphone]
```

| Permission | The app can | How |
|---|---|---|
| `network` | connect to any website (saved secrets stay out of reach) | `fetch` and WebSocket over `https:` / `wss:` |
| `clipboard` | read the clipboard | `api.ui.readClipboard()` |
| `notifications` | send a Mac notification while Helenite is in the background | `api.ui.systemNotification(title, body)` |
| `camera`, `microphone` | use them | `navigator.mediaDevices.getUserMedia` |
| `location` | know where this Mac is (macOS asks too) | `navigator.geolocation` |
| `screen` | record the screen the user picks, every time | `navigator.mediaDevices.getDisplayMedia` |
| `devices` | connect to a USB, serial, Bluetooth or HID device the user picks from a list; the pick lasts until Helenite quits | `navigator.usb.requestDevice`, `navigator.serial.requestPort`, `navigator.bluetooth.requestDevice`, `navigator.hid.requestDevice` |
| `fullscreen` | go full screen | `el.requestFullscreen()` |
| `popups` | open web pages without a click | `window.open` |
| `storage` | keep data in browser storage, separate for each app | `localStorage`, IndexedDB |
| `eval` | run code it builds from text | `eval`, `new Function` |
| `folders` | open a folder outside the project that the user picks | `api.files.pickFolder()`, then `list`, `read`, `write` |

`api.permissions.query(name)` answers `"granted"`, `"denied"` or `"prompt"` without asking; `api.permissions.request(name)` asks. Allowing one reloads the view (not for `clipboard`, `notifications`, `popups` and `folders`), so ask early or keep what the user typed in `api.store`. Never available: Helenite's own window, Node, and another app's data.

#### Notifications

```js
await api.permissions.request("notifications"); // on a click, while the user is looking
const sent = await api.ui.systemNotification("Water the ferns", "Last watered 6 days ago.");
if (!sent) api.ui.notice("Water the ferns"); // Helenite is in front, so nothing was shown
```

- The first line is always `<App name>: <title>`. `title` is 1 to 80 characters; `body` is optional, up to 200, and may run over several lines. The icon is Helenite's.
- It resolves `true` when shown and `false` while a Helenite window has focus. At most 5 a minute per app.
- Clicking it brings Helenite forward, shows the project and opens the app.
- Only an open app view can send one, not a job or a service. If macOS has notifications turned off for Helenite, nothing appears and the app cannot tell.
- Errors (`err.code`): `denied`, `invalid-spec`, `notification-rate`, `unavailable`.

### Running code the app builds

An app that runs code it makes while it runs (a live code editor, a playground) declares `code: true`. The frame's `script-src` then also allows `blob:` URLs, so the app can import a module it wrote:

```js
const url = URL.createObjectURL(new Blob([`export default (ui, el) => {\n${source}\n}`], { type: "text/javascript" }));
try {
  const mod = await import(url); // a syntax error rejects here
  await mod.default(kit, el); // a runtime error throws here
} finally {
  URL.revokeObjectURL(url);
}
```

- The code gets nothing new: it runs in the same frame, with the same `api` and the same limits. Inline scripts and `data:` scripts stay blocked, and so do `eval` and `new Function` unless the user allows the `eval` permission.
- It does let the app turn data (a note, a fetched response, a link's params) into code, so the user is asked to approve it: "Run code it builds while it runs". Run only what the user wrote or chose to run, never a deep link's params.
- A blob module has no folder: it cannot `import` the app's files by relative path. Pass it what it needs, as `kit` and `el` above.
- An endless loop in the code hangs the app's frame, so run it when the user asks, not on each keystroke.

## Testing an app

A view is an ES module with a default export, so you can test it with vitest under jsdom: import `view.js`, call it with a root element and a fake `api` (an object with the calls the view uses), and check the DOM. `plugins/core-build/test/create-helenite.test.ts` does this for the template. See [testing.md](./testing.md).
