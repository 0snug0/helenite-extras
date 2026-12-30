# Building for Helenite

Helenite is a Mac workspace where you and your coding agents plan the work, build the software and run it. These pages are for developers who build for it: plugins, themes and project apps (sandboxed micro-apps that live in a project's `Apps` folder). Plugins use the Obsidian API, so Obsidian plugins and themes run too, and Helenite adds the `helenite` module of design-system parts.

Start with [getting-started.md](./getting-started.md): a working plugin in five minutes.

| Page | What it covers |
| --- | --- |
| [getting-started.md](./getting-started.md) | Scaffold, build, install and turn on a plugin. |
| [plugins.md](./plugins.md) | Lifecycle, the manifest and its `helenite` range, settings tabs, commands and the ribbon, data, permissions, running in Obsidian too. |
| [design-system.md](./design-system.md) | The `ui` parts: which one to use for what, and where the reference is. |
| [panes.md](./panes.md) | A design per pane: side panel, main area, bottom dock and embed; `ui.watchPane`, the patterns, and project apps' placement. |
| [themes.md](./themes.md) | Variables, public classes, light and dark, snippets, and what reaches project apps. |
| [vault-apps.md](./vault-apps.md) | `app.md`, views, the capability `api`, `@helenite/ui-kit`, and the sandbox. |
| [app-database-hosts.md](./app-database-hosts.md) | Where a moved app database lives: the gateway at Cloudflare or Supabase, its protocol, and what Helenite offers Deploy. |
| [app-platforms.md](./app-platforms.md) | Why project apps are built with Vite and Preact (Astro, Next, SvelteKit compared), and the static web export of `app-site` and `app-docs`. |
| [testing.md](./testing.md) | Unit tests, the plugin test harness, typechecking against `@helenite/types`, screenshots. |
| [publishing.md](./publishing.md) | Sharing a plugin, theme or app today. |
| [code-rules.md](./code-rules.md) | The rules every Helenite source file follows: modules, 500 lines at most, one definition, one checker. |

## The dev kit

- **`packages/create-helenite`**: a scaffolder with three templates.

  ```
  node packages/create-helenite/bin.mjs <dir> --template plugin|theme|app [--name "My thing"] [--id my-thing]
  ```

  It never writes into a folder that is not empty. `--id` defaults to the name made lowercase with hyphens, or to the folder's name. Ids are 2 to 41 lowercase letters, digits and hyphens, starting with a letter; a plugin id may not start with `core-`. A name may hold quotes, backslashes and any Unicode, but no slash or line break, and may not start with a dot.
- **`@helenite/types`** (`packages/types`): the types of the `helenite` module, generated from the runtime module so they cannot drift. Published to npm; the plugin template depends on it (`"types": ["@helenite/types"]` in its `tsconfig.json`).
- **`@helenite/ui-kit`** (`packages/ui-kit`): the design-system parts for project apps. Published to npm: the Vite templates (`app-vite`, `app-docs`, `app-site`) depend on it by version, and `npm update` takes a newer one. The `app` and `app-pages` templates have no build step, so they get a bundle in `ui-kit.js`.
- **The plugin test harness** (`plugins/core-build/test/harness.ts`): loads a built plugin into a real Helenite `App` under vitest and jsdom. See [testing.md](./testing.md).
- **Settings, Design system**: every part, live, next to the code that draws it.

`create-helenite`, `@helenite/types`, `@helenite/ui`, `@helenite/ui-kit` and `@helenite/connectors` are on npm, published with each release. Sharing what you build is in [publishing.md](./publishing.md).

## Reference

- [docs/design-system/README.md](../design-system/README.md): every `ui` part, its options and its handle.
- [docs/design-system/STYLING.md](../design-system/STYLING.md): every public class and `--hel-*` variable.
- `catalog/plugins/sample-design-system`: a plugin that uses every part with no CSS of its own, with screenshots and a test.
- `catalog/plugins/sample-letterboxd-account`: a plugin that adds an account type (its README explains the contract).
