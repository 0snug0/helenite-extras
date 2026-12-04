<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/helenite-logo-dark.svg">
  <img src="docs/brand/helenite-logo.svg" alt="Helenite" height="48">
</picture>

# helenite-extras

The Helenite design system (`packages/ui`, `ui-kit`, `types`, `base-theme`), SDK (`create-helenite`, `connectors`), agent skills (`helenite-cc`), docs, and the catalog of plugins, themes and apps that Helenite installs from.

## Open it as a vault

To write a plugin, an app or a theme, clone this repository and open the folder in Helenite as a vault:

```
git clone https://github.com/0snug0/helenite-extras.git
```

In Helenite, choose **Open folder as vault** and pick the clone, then open [Start here](<Start here.md>). Its apps are in the vault straight away, with nothing to install or build:

- **Design System**: every design-system part live, with code you can edit and run, and the theme's tokens.
- **Plugin Studio**: the guides and examples from `docs/`, a form for a new project and a design-system check of your projects, linked to the Design System app.

What Helenite writes while the folder is open (its config folder, app grants, session notes) is ignored by git.

## Build it

The Helenite app mounts this repository as a git submodule at `extras/`, and lists `extras/Apps` so the same apps show up in its vault. The repository also builds on its own:

```
pnpm install
pnpm build        # base CSS, the catalog plugins' dist/
pnpm typecheck
pnpm test         # package tests, plus node --test test/ for the catalog
```

Tests that load the real plugin API (the catalog plugins' `plugin.test.ts`, the connectors' settings tabs) need the app's runtime. They run from the app (`pnpm test` there) and are skipped in a standalone clone. `packages/types/helenite.d.ts` is generated from the app's `helenite` module and committed; the app regenerates it with `pnpm --filter @helenite/types build`.

Every vitest config sets `globalSetup` to `scripts/vitest-cleanup.mjs` (a test checks it), so a run leaves no temp folder behind. In the app it hands over to the app's setup, which also ends the run's processes and launchd jobs; a standalone clone removes the run's `TMPDIR` when it ends (`HELENITE_TEST_KEEP=1` keeps it).

## What is here

| Path | What |
| --- | --- |
| `packages/ui`, `ui-kit`, `base-theme`, `types` | The design system: the `helenite` module's parts, the vault-app kit, the CSS, the plugin types |
| `packages/create-helenite`, `connectors` | The SDK: the scaffolder and the connector SDK with the first-party connectors |
| `packages/helenite-cc` | The Claude Code plugin with Helenite's skills |
| `docs/dev`, `docs/design-system` | The developer guide and the design-system reference |
| `catalog/plugins/*` | Plugins that ship from here |
| `templates/movie-tv` | A vault template; its `Apps/Media` is a catalog app |
| `templates/work-home` | A work vault template with sample notes; its `Apps/Home` is a catalog app with five pages (Today, Follow-ups, Inbox, Customers, Review), built with Vite and Preact from `setup/home-app`, and a request contract for actions a vault plugin runs ([its README](templates/work-home/README.md)) |
| `Apps/Design System` | A vault app showing every `@helenite/ui-kit` part and the theme's tokens, built with Vite and Preact from `packages/design-system-app`. `scripts/design-system-app.mjs` regenerates its demos (a test fails while they are stale; see [its README](<Apps/Design System/README.md>)) |
| `Apps/Plugin Studio` | A vault app with the guides and examples from `docs/`, a form in steps that makes a new plugin, app or theme (with your agent, or a command to copy), and a design-system check of a project, linked to the Design System app. Open this repository as a vault to use it. The folder is a build: the source is `packages/plugin-studio` (Preact and `@helenite/ui-kit`, built by Vite; [its README](packages/plugin-studio/README.md)), and `scripts/plugin-studio-docs.mjs` regenerates its `src/docs/docs.js` and `src/check/data.js` (a test fails while they or the build are stale). The check also runs as `node scripts/design-check.mjs <folder>` ([Check a project](docs/dev/design-system.md#check-a-project)) |
| `catalog.json` | What the plugin browser lists |

## The catalog

`catalog.json` is `{ "version": 1, "entries": [...] }`. Each entry has:

| Field | |
| --- | --- |
| `id` | `^[a-z0-9][a-z0-9-]*$`; for a plugin, its manifest id |
| `name`, `description`, `author` | Shown in the browser |
| `kind` | `plugin`, `theme`, `app` or `design-system` |
| `path` and `files` | An item in this repository: a folder under `catalog/` or `templates/` and the files in it to install (relative, no `..`) |
| `repo` | Or an item in another GitHub repository (`owner/name`): installed as an Obsidian-style release (plugin) or theme repository |

Exactly one of `path` and `repo`. The app reads `catalog.json` at the latest release tag and drops any entry that breaks these rules (`scripts/catalog.mjs` is the reference; `node --test test/` checks the real file). The browser shows extras and Obsidian side by side and the extras entry wins on the same id. Design systems are not installed from the browser yet (they are used through `create-helenite --design-system`).

The catalog's own plugins are in `catalog/plugins/`, each with its source, tests and built `dist/`. One of them, **Meeting Merge** (`helenite-meeting-merge`), keeps one note per meeting: it finds meeting notes written twice by different tools (same event id, start time or title), merges them with links updated, and combines several generated summaries in a note into one block. See [its README](catalog/plugins/helenite-meeting-merge/README.md).

The apps in `Apps/` are not catalog entries: they come with a clone of this repository, where they match the sources and docs beside them. The catalog's in-repository paths stay `catalog/` and `templates/`.

## Releasing

```
node scripts/release.mjs v0.2.0
git push --follow-tags
gh release create v0.2.0
```

`release.mjs` builds each `catalog/plugins/<dir>` into its `dist/`, points that plugin's entry at the `dist` folder with the files written, validates the catalog, commits (dist is git-ignored, so it is added by force) and tags. The release tag is what the app installs from, so push the tag and publish the release before expecting the browser to see it.
