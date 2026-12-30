# Plugins

A Helenite plugin is an Obsidian plugin. It extends `Plugin` from `obsidian`, has the same lifecycle, and ships as the same folder: `manifest.json`, `main.js` and an optional `styles.css`. Helenite implements the Obsidian API itself (`packages/obsidian-api`), so the `obsidian` module your bundle requires at run time is Helenite's. Helenite adds a second module, `helenite`, with its design-system parts.

The quickest start is the template: `node packages/create-helenite/bin.mjs my-plugin --template plugin` ([getting-started.md](./getting-started.md)).

## Where plugins live

| Folder | Scope |
| --- | --- |
| `~/.helenite/plugins/<id>/` | Your plugins. Every project can use them. |
| `<vault>/.helenite/plugins/<id>/` | One project's own copy. In that project it wins over your plugin with the same id. |
| `plugins/core-*` in the repository | Core plugins, shipped with Helenite. |

Turn a plugin on in Settings, **Plugins**, under **Built in** or **Installed**. The switch is for all projects; the folder icon on its row sets it only for one, which is saved in `<vault>/.helenite/config.json` only where it differs. A plugin that only one project has is listed under the project's name.

Helenite reads the plugin folders at startup, so a new folder needs a restart. After that, an enabled plugin reloads by itself when its `main.js`, `manifest.json` or `styles.css` changes.

## Lifecycle

Each open project has its own window content and its own `app`, as in Obsidian. A plugin of yours that is on in three projects therefore runs three times, once per project, each with that project's `this.app`. Use `onload` and `onunload` as in Obsidian, and register what you add (`this.registerEvent`, `this.register`, `this.addCommand`, `this.registerView`) so that turning the plugin off, or a hot reload, removes it.

Loading a plugin evaluates `main.js` as CommonJS with a `require` that serves `obsidian`, `helenite`, `moment`, the CodeMirror and Lezer packages Obsidian shares with plugins (one copy, the host's; the list is in `apps/desktop/src/renderer/host-require.ts`), and Node's and Electron's modules. Bundle everything else, and keep those external. The template's `build.mjs` does this with esbuild, as does `plugins/core-build/build.mjs` for the plugins in this repository.

## The manifest

```json
{
  "id": "my-plugin",
  "name": "My Plugin",
  "version": "0.1.0",
  "minAppVersion": "1.4.0",
  "description": "What it does.",
  "author": "You",
  "isDesktopOnly": false,
  "helenite": "^0.1.0"
}
```

| Key | What Helenite does with it |
| --- | --- |
| `id` | The folder name and the plugin's id. It may not contain `#` (Helenite skips such a plugin). |
| `name`, `version`, `description`, `author` | Shown in Settings. Command names are prefixed with `name`. |
| `helenite` | The Helenite versions the plugin works with (below), or an object with more Helenite settings. |
| `permissions` | Opts into Helenite's permission prompt ([below](#permissions)). |
| `minAppVersion`, `isDesktopOnly` | Kept for Obsidian. Helenite does not check them. |

### The `helenite` range

The range is either the whole value or, when `helenite` is an object, its `version`:

```json
{ "helenite": "^0.1.0" }
{ "helenite": { "version": "^0.1.0", "settings": { "*": "overridable" } } }
```

| Form | Means |
| --- | --- |
| `0.1.0` | Exactly that version. |
| `>=0.1.0` | That version or later. |
| `^1.2.0` | 1.2.0 or later, below 2.0.0. |
| `^0.1.0` | 0.1.0 or later, below 0.2.0 (for `0.y.z`, the minor must match). |

Any other form is unreadable. When the range is unreadable or not met, Helenite does not load the plugin and shows a notice saying why. Without a range, it loads on every version. The running version is `version` from `helenite` (`0.1.0` today). The check is in `packages/obsidian-api/src/helenite-range.ts`.

### `helenite.settings`: what one project may change

Two words only: **All projects** and the project's name. Most screens need no control. Which part answers which question:

- Which projects a screen **shows**, when it holds more than one: `ui.projectFilter`, first in the header.
- Whether one project may **change** a setting: the manifest below and `ui.settings.saves` on its row. Helenite draws the folder icon. Never draw a switch.
- Which projects may **use** something: `ui.settings.vaultScope`.

A setting is for all projects, and is kept in `data.json` in your plugin's folder. One project can have its own value for some of them; Helenite stores those keys in `<project>/.helenite/plugin-settings/<id>.json` and layers them on top when the plugin calls `loadData()`. Your code calls `loadData()` and `saveData()` as usual, and Helenite routes each key.

To say which keys one project may change, tag them:

```json
{ "helenite": { "settings": { "*": "overridable", "apiKey": "global", "lastFolder": { "scope": "vault", "label": "Last folder" } } } }
```

- `global`: one value for all projects.
- `overridable`: the value for all projects, unless a project sets its own. Its row on your settings page gets the folder icon that does so ([Settings tabs](#settings-tabs)).
- `vault`: each project has its own.

`"*"` is for every key you do not name. A plugin without `helenite.settings` still works: a project either follows all of its settings or keeps a separate copy of them all.

### `helenite.accounts`: account types

A plugin can also add an account type (a service whose accounts projects can be allowed to use). That uses a second entry, `accounts.js`, declared under `helenite.accounts`. See `catalog/plugins/sample-letterboxd-account/README.md`.

Access is all or nothing per account and project: a project that you let use an account may call every method the type declares. Helenite enforces that with the type's `hosts`, not with capabilities:

- `hosts` is the guard. Main limits every request a method makes (including each redirect hop) to the type's `hosts`, and fills `{{secret:NAME}}` placeholders from the account's secrets.
- `capabilities` in `accountTypes` are labels only (an `id`, a `label`, a `risk` shown in Settings). They grant and refuse nothing, and methods may map to them for display.
- `http` and `paths` on a capability are ignored if present (old manifests keep loading). Requests are bounded by host, not by method or path.

### `helenite.inbox`: kinds of item a plugin publishes to the inbox

A plugin that adds its own items to the Agent inbox lists their kinds here. The inbox refuses, and logs, a kind that is not listed.

```json
"helenite": { "inbox": { "kinds": ["agent-proposal", "agent-run"] } }
```

## The inbox

The Agent inbox lists what waits on the user: agent questions, and the items plugins publish. `inbox` in the `helenite` module lets a plugin show it cut down to its own items, and add its own. When the Agent inbox plugin is off, `inbox.available` is false and a mount draws nothing; a mount made before it loads draws once it does.

```ts
import { inbox } from 'helenite';

// Show the questions asked by the sessions of the Work queue's tickets, and its own tickets.
const list = inbox.mount(el, { filter: { sources: ['ticket'] }, empty: 'Nothing in the queue needs you.' });
list.onCount((n) => badge.set(n));
this.register(() => list.destroy());

// Publish your own items. Kinds must be listed under "helenite": { "inbox": { "kinds": [...] } } in your manifest.
this.register(inbox.publish({
  id: this.manifest.id,
  kinds: [{ id: 'agent-run', label: 'Waiting runs', icon: 'play' }],
  items: () => waiting.map((r) => ({
    id: r.id, publisher: this.manifest.id, kind: 'agent-run', origin: { source: 'agent', agentId: r.agent },
    title: r.name, sub: r.why, tone: 'warning', toneLabel: 'Waiting for you',
    answer: { open: () => openRun(r), actions: [{ icon: 'play', label: 'Run', onClick: () => run(r) }] },
  })),
  onChange: (cb) => events.on('changed', cb),
}));
```

- `filter` (`InboxFilter`): `sources` (`chat`, `ticket`, `agent`, `app`), `ticketIds`, `agentIds`, `appIds`, `sessionIds`, `publishers`, `kinds`, `vault` (`this`, the default, or `all`). Fields combine with AND, values inside one field with OR; `{}` is the whole inbox. It is a plain object, so a view can keep it in its state for Back and Forward.
- `answer`: `dialog` (the default) opens a question in the answer dialog over the app, and its "next" stays inside the filter; "Go to chat" is in the row's menu. `inline` draws the answer card in the row.
- `layout`: `flat` (the default), one list; `groups`, under Chats, Tickets, Agents and Apps.
- The handle: `setFilter(filter)`, `count()`, `onCount(cb)`, `destroy()`.
- A published item (`InboxItem`) is drawn as a list row: `title`, `sub`, `tag` (default: the kind's label), a dot in `tone` with `toneLabel`. A click runs `answer.open()`; `answer.actions` are its icon buttons. Call your `onChange` callback whenever `items()` would return something else.
- Reading and opening: `inbox.items(filter)` lists what a filter selects, oldest first (mutes not applied); `inbox.open(publisher, id)` opens one item (a question in the answer dialog, a published item through its own `answer.open`); `inbox.openView(filter)` opens the Inbox view cut down to the filter; `inbox.onChange(cb)` is called on every change. Each returns nothing useful while the Agent inbox is off.
- Apps publish through the app host, as publisher `app:<id>`, with the kinds their app manifest declares (`inbox: { kinds }`); see [vault-apps.md](./vault-apps.md).
- The user can mute a publisher in the Agent inbox settings. Its items then leave the Inbox pane and the rail peek; a mount with a filter still shows them.

## Fixing a failed command

A ticket in the Work queue can hold a command that the user runs there. When one fails, the queue gives what it printed to every enabled plugin with a `runFix` method. It shows the first answer above the output, as one sentence with one button. Answer when the output asks for something your plugin can do. The Deploy plugin does, for errors that say to press **Update** on one of the project's apps.

```ts
interface RunFix {
  id: string;                       // the same fix gets the same id
  text: string;                     // one sentence, shown as plain text
  action?: {                        // left out: the queue offers Ask an agent
    label: string;
    leaves?: boolean;               // it opens something: the ticket's dialog closes first
    run(step: (text: string) => void): Promise<void>; // `step` shows progress; reject with why
  };
  done?: string;                    // said after `run` resolves, such as "Media is updated."
  failed?: { label: string; run(): Promise<void> }; // the button after `run` rejects
}

class MyPlugin extends Plugin {
  async runFix(output: string, about: { command: string }): Promise<RunFix | null> {
    if (!output.includes('press Update on Media in My plugin')) return null;
    return {
      id: 'update:media',
      text: 'This command needs Media updated first.',
      action: { label: 'Update Media', run: (step) => this.update('media', step) },
      done: 'Media is updated.',
    };
  }
}
```

- `output` is plain text: the last 200 lines, with wrapped lines joined and no colour codes. `about.command` is the command that failed.
- **Never save, log or send the output.** It can hold passwords.
- Return `null` for anything you do not know. A plugin that throws, or takes more than 3 seconds, counts as no answer. So look at what you have, and do not ask the network.
- Check what is really there, and do not repeat what the output says: the app may be up to date already, or not be yours.
- Nothing runs by itself. `action.run` and `failed.run` are called only when the user clicks their button, which can be long after you answered: look again before you change anything. The command runs again only on the user's own click too.
- `text`, `done`, each step and the reason of a rejection are shown as plain text, not as markdown or HTML.
- With `leaves`, no progress and no `done` are shown, and a rejection becomes a notice. The `failed` button always closes the dialog first.
- When a fix with a `done` worked and the command then fails with a fix of the same `id`, the queue does not offer it again. It says so, and offers Ask an agent. Give an answer such as "it is up to date already" the same `id` as the update.

## Back and Forward

**Required.** Every view a plugin registers must work with the Back and Forward buttons at the top of its tab. Helenite records a tab's history from view states: whatever the user would call "another screen" (a tab inside the view, an opened item, a wizard step) belongs in `getState` / `setState`, and the view moves there by asking its leaf. Drawing the new screen straight from a click handler leaves Back doing nothing.

```ts
class MyView extends ItemView {
  private page = 'list';
  getViewType() { return VIEW; }
  getDisplayText() { return 'My view'; }
  getState() { return { page: this.page }; }
  async setState(state: any, result: ViewStateResult) {
    this.page = typeof state?.page === 'string' ? state.page : this.page;
    this.draw();
    result.history = true; // Obsidian records the step when a view says so
    await super.setState(state, result);
  }
  async onOpen() { this.draw(); }
  private draw() { /* from this.page; a click calls this.go(...) */ }
  private go(page: string) { void this.leaf.setViewState({ type: VIEW, state: { page } }); }
}
```

- `getState` returns the whole place, so a state from earlier in the history restores it completely.
- `setState` does not wait on the network or the disk: draw what you have, then load.
- Filters, sorting, scrolling and opening a collapsed row are not screens; leave them out.
- Drafts the user has typed stay on the view instance; a step back inside the view must not throw them away.
- A view with its header hidden has no buttons to press: keep the header.

## Settings tabs

Use `PluginSettingTab` as in Obsidian, and draw the page with the `ui.settings` parts so it matches Helenite's own settings:

```ts
import { Plugin, PluginSettingTab, Setting } from 'obsidian';
import { ui } from 'helenite';

class MySettingTab extends PluginSettingTab {
  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const general = ui.settings.section(containerEl, 'General');      // a heading and a container for its rows
    const sync = new Setting(general).setName('Sync')                 // Obsidian's Setting; ui.settings.row is the same class
      .addToggle((t) => t.setValue(this.plugin.settings.sync).onChange((v) => { this.plugin.settings.sync = v; void this.plugin.saveData(this.plugin.settings); }));
    ui.settings.saves(sync, this.plugin, 'sync', true);               // the row edits the saved key `sync`, which starts as true
    ui.settings.subpageRow(this.app, general, {                        // a row that opens a page with a Back button
      name: 'Items', desc: '3 items', title: 'Items',
      render: (page) => ui.table(page, { columns: [{ key: 'name', title: 'Name', cell: (r) => r.name }], rows: items }),
    });
  }
}
```

`ui.settings.saves(row, plugin, key, initial)` says which saved key a row edits. Call it after the row has its control. When the manifest's `helenite.settings` tags the key `overridable` and a project is open, Helenite draws the folder icon that sets it only for that project, and the line that says so. You save with `saveData` as always: Helenite sends the key to the right file. A tab made with `getSettingDefinitions` needs nothing: each `control.key` is its saved key.

The other settings parts are `summaryRow` (a row with a one-line summary, and optionally an icon before the name), `openSubpage` (a sub-page without a row), `card` (a bordered card whose head is a `Setting`), `vaultScope` (which projects may use something) and `onlyHere` (the same folder icon, for a row your plugin stores itself). [design-system.md](./design-system.md) says when to use which; [the reference](../design-system/README.md#uisettings) has their options.

## Commands and the ribbon

`this.addCommand({ id: 'say-hello', name: 'Say hello', callback })` registers `<plugin id>:say-hello`, shown in the command palette as "<plugin name>: Say hello". Users can bind a hotkey to it in Settings, Hotkeys.

`this.addRibbonIcon(icon, title, callback)` adds a button to the left rail. Helenite's rail groups icons: your plugins' icons at the top, and the icons of plugins on only in this project (a project's own copy, or one turned on here while off by default) next to the project's circle.

## Data

`loadData()` and `saveData()` read and write the plugin's `data.json`, with the project layering above for your plugins. `loadData()` resolves to `null` on the first run, so merge it with your defaults (the template's `src/settings.ts` shows one way). A project's own copy of a plugin keeps its `data.json` in its own folder.

## Permissions

Helenite sorts plugins by what their manifest says:

- **Core plugins** ship with Helenite and are trusted.
- **Plugins that declare `permissions`** are Helenite plugins. When the user turns one on, Helenite lists what it asks for and asks to allow it, and asks again whenever the list changes. The permissions are `fs:vault` (read and write files in this project), `net:<host>` (connect to a host, `*.example.com` or `*` allowed), `shell` (run commands) and `agent:tools` (register and call tools for the AI agent). An unknown or malformed entry stops the plugin from loading.
- **Plugins without `permissions`** are treated as Obsidian community plugins: they run with full access, and turning one on shows a warning ("Enable My Plugin?", with **Enable anyway**) once per version.

```json
{ "permissions": ["fs:vault", "net:api.example.com"] }
```

What was granted is kept as a guard (`app.plugins.getPermissionGuard(id)`, with `checkNet(url)` and `require(permission)`). Helenite does not yet route every plugin API through the guard, so treat `permissions` as an honest declaration the user approves, not as a sandbox. Project apps are the sandboxed option ([vault-apps.md](./vault-apps.md)). The code is in `packages/plugin-permissions`.

## Running in Obsidian too

`helenite` exists only in Helenite. A static `import { ui } from 'helenite'` makes the plugin Helenite-only: in Obsidian, loading it throws. To support both, require it in a `try` and fall back to Obsidian's UI:

```ts
import { Notice } from 'obsidian';

let hel: typeof import('helenite') | undefined;
try { hel = require('helenite'); } catch {}

if (hel) hel.ui.notice('Saved', { kind: 'success' });
else new Notice('Saved');
```

`typeof import('helenite')` is only a type, so it adds nothing to the bundle. Keep `helenite` external in your bundler either way. Give the plugin a `helenite` range so an older Helenite refuses it with a clear notice instead of failing later.
