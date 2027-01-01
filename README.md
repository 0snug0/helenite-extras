<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/helenite-logo-dark.svg">
  <img src="docs/brand/helenite-logo.svg" alt="Helenite" height="48">
</picture>

# helenite-extras

[Helenite](https://github.com/0snug0/helenite) is a Mac workspace where you and your coding agents plan the work, build the software and run it, all from plain files on your computer. This repository holds what you build with.

[![Helenite in 54 seconds: play the intro video](docs/brand/intro/poster.png)](https://0snug0.github.io/helenite-extras/intro/helenite-intro.mp4)

The Helenite design system (`packages/ui`, `ui-kit`, `types`, `base-theme`), SDK (`create-helenite`, `connectors`), agent skills (`helenite-cc`), docs, and the catalog of plugins, themes and apps that Helenite installs from.

## Open it as a vault

To write a plugin, an app or a theme, clone this repository and open the folder in Helenite as a vault:

```
git clone https://github.com/0snug0/helenite-extras.git
```

Run `pnpm install`, which builds its apps (built files are not in git), then in Helenite choose **Open folder as vault**, pick the clone and open [Start here](<Start here.md>). Its apps:

- **Design System**: every design-system part live, with code you can edit and run, and the theme's tokens.
- **Plugin Studio**: the guides and examples from `docs/`, a form for a new project and a design-system check of your projects, linked to the Design System app.

What Helenite writes while the folder is open (its config folder, app grants, session notes) is ignored by git.

## Build it

The Helenite app mounts this repository as a git submodule at `extras/`, and lists `extras/Apps` so the same apps show up in its vault. The repository also builds on its own:

```
pnpm install
pnpm build        # base CSS, the catalog plugins' dist/, the apps in Apps/
pnpm build:release  # all of that, plus the Work Home app and create-helenite's vendor/: everything a release ships
pnpm typecheck
pnpm test         # package tests, plus node --test test/ for the catalog
```

Tests that load the real plugin API (the catalog plugins' `plugin.test.ts`, the connectors' settings tabs) need the app's runtime. They run from the app (`pnpm test` there) and are skipped in a standalone clone. `packages/types/helenite.d.ts` is generated from the app's `helenite` module and committed; the app regenerates it with `pnpm --filter @helenite/types build`.

Built files are never committed (`.gitignore` lists them): commit sources only. CI (`.github/workflows/ci.yml`) runs `pnpm build:release`, `pnpm typecheck`, `pnpm test` and `pnpm check:size` on every pull request, then packs the release artifact, so a change that would break a release fails before it merges. Tests that look at a build skip until it exists.

Every vitest config sets `globalSetup` to `scripts/vitest-cleanup.mjs` (a test checks it), so a run leaves no temp folder behind. In the app it hands over to the app's setup, which also ends the run's processes and launchd jobs; a standalone clone removes the run's `TMPDIR` when it ends (`HELENITE_TEST_KEEP=1` keeps it).

## What is here

| Path | What |
| --- | --- |
| `packages/ui`, `ui-kit`, `base-theme`, `types` | The design system: the `helenite` module's parts, the vault-app kit, the CSS, the plugin types |
| `packages/demos` | The product demos the docs and the site show: scripted, looping animations drawn from design-system parts (`<Demo name="write\|agent\|queue\|build" />`), and a recorder that saves them as videos ([its README](packages/demos/README.md)) |
| `packages/docs-starlight` | For comparison only: `docs/site` drawn by Astro Starlight instead of our docs renderer. A website, not a vault app, and in no release. `pnpm --filter @helenite/docs-starlight compare` runs it; the root build and test leave it alone ([its README](packages/docs-starlight/README.md)) |
| `packages/create-helenite`, `connectors` | The SDK: the scaffolder and the connector SDK with the first-party connectors |
| `packages/helenite-cc` | The Claude Code plugin with Helenite's skills |
| `docs/dev`, `docs/design-system` | The developer guide and the design-system reference |
| `catalog/plugins/*` | Plugins that ship from here |
| `templates/movie-tv` | A vault template; its `Apps/Media` is a catalog app |
| `templates/work-home` | A work vault template with sample notes; its `Apps/Home` is a catalog app with five pages (Today, Follow-ups, Inbox, Customers, Review), built with Vite and Preact from `setup/home-app`, and a request contract for actions a vault plugin runs ([its README](templates/work-home/README.md)) |
| `Apps/Design System` | A vault app showing every `@helenite/ui-kit` part and the theme's tokens, built with Vite and Preact from `packages/design-system-app`. `scripts/design-system-app.mjs` regenerates its demos (a test fails while they are stale; see [its README](<Apps/Design System/README.md>)) |
| `Apps/Plugin Studio` | A vault app with the guides and examples from `docs/`, a form in steps that makes a new plugin, app or theme (with your agent, or a command to copy), and a design-system check of a project, linked to the Design System app. Open this repository as a vault to use it. The folder is a build: the source is `packages/plugin-studio` (Preact and `@helenite/ui-kit`, built by Vite; [its README](packages/plugin-studio/README.md)), and `scripts/plugin-studio-docs.mjs` regenerates its `src/docs/docs.js` and `src/check/data.js` (a test fails while they are stale). The check also runs as `node scripts/design-check.mjs <folder>` ([Check a project](docs/dev/design-system.md#check-a-project)) |
| `Apps/Community Hub` | A vault app that lists the plugins, apps and themes in [the registry](registry), with what each one asks for, its checks and how to install it. The same source is the website at <https://0snug0.github.io/helenite-extras/>, published by `.github/workflows/hub.yml` (switch Pages on once: Settings, Pages, GitHub Actions). The source is `packages/community-hub`; `pnpm --filter @helenite/community-hub build:web` exports the site into its `dist/web/` |
| `registry/` | One file per catalog entry, and the maintainer's `maintainer.json` |
| `packages/registry` | The registry's rules and the types of the Hub's `index.json` |
| `catalog.json` | What the plugin browser lists, generated from `registry/` |

## The catalog

Each item is one file, `registry/<id>.json`. `catalog.json` is generated from those files: never edit it by hand.

To add or change an entry, edit its file, run `node scripts/registry.mjs generate`, commit both and open a pull request. `node --test test/` fails while `catalog.json` is stale or an entry file is bad.

An entry file has:

| Field | |
| --- | --- |
| `id` | `^[a-z0-9][a-z0-9-]*$`; for a plugin, its manifest id |
| `name`, `description`, `author` | Shown in the browser |
| `kind` | `plugin`, `theme`, `app` or `design-system` |
| `path` and `files` | An item in this repository: a folder under `catalog/` or `templates/` and the files in it to install (relative, no `..`) |
| `repo` | Or an item in another GitHub repository (`owner/name`): installed as an Obsidian-style release (plugin) or theme repository |
| `categories` | Optional: a list of category names |
| `screenshots` | Optional: a list of `https` links |
| `deprecated` | Optional: `true` retires the entry, leaving it out of `catalog.json` |

Exactly one of `path` and `repo`; any other field is an error (`packages/registry` is the reference).

`catalog.json` is `{ "version": 1, "entries": [...] }`, ordered by id, with each entry's `id`, `name`, `kind`, `description`, `author` and `path` with `files`, or `repo`. `registry/maintainer.json` holds the versions the maintainer has reviewed (`verified`) and the plugin ids allowed to match an Obsidian plugin's (`allowShadow`); it is owned in `.github/CODEOWNERS`.

The app reads `catalog.json` at the latest release tag and drops any entry that breaks its rules (`scripts/catalog.mjs`). The browser shows extras and Obsidian side by side and the extras entry wins on the same id. Design systems are not installed from the browser yet (they are used through `create-helenite --design-system`).

The apps in `Apps/` are not catalog entries: they come with a clone of this repository (built by `pnpm install` or `pnpm build`) and with each release artifact. In a clone, each app folder's `package.json` builds it from `packages/`, so an app that will not start for want of its `view.js` is fixed with the Reload button on its tab. The release artifact leaves that file out. The catalog's in-repository paths stay `catalog/` and `templates/`.

## Releasing

Merge pull requests with a merge commit (`gh pr merge --merge`), never a squash. Helenite's pull request is open at the same time and its `extras` submodule names the head of this branch: a merge commit keeps that commit on main, while a squash makes a new one and leaves Helenite pointing at a commit main does not have, which its packaging and pointer sync refuse.

Every merge to main that passes CI is a release; nobody tags by hand. `.github/workflows/release.yml` runs after CI on main and:

1. Works out the version, `<major>.<minor>.<commits on main>` (major and minor from the root `package.json`; `scripts/release-files.mjs`). Bump them there for a breaking or a notable change.
2. Runs `pnpm build:release` and packs `helenite-extras-<version>.tar.gz` with its `.sha256` (`scripts/release-artifact.mjs`): one folder holding the catalog and everything it installs, the built apps in `Apps/`, the design-system stylesheet, `helenite-cc` and `create-helenite` with its `vendor/`, in this repository's own paths.
3. Tags `v<version>` on a commit of its own: main's commit plus the built files (`scripts/release.mjs`). The app's plugin browser reads `catalog.json` and each item's files at the latest release tag, so the tag must carry the build; main never does.
4. Publishes the GitHub release with the artifact, its checksum, `release.json` and the package tarballs, marked latest.
5. Packs `@helenite/types`, `@helenite/ui`, `@helenite/ui-kit`, `@helenite/connectors` and `create-helenite` at that version (`scripts/release-packages.mjs`; `ui`, `ui-kit` and `connectors` ship `dist/` JS and `.d.ts` files built from their TypeScript) and publishes them to npm with [trusted publishing](https://docs.npmjs.com/trusted-publishers): the job has the `id-token: write` permission, and pnpm trades its OIDC token for a short-lived npm one, so no npm token is stored. Each package names this repository and `release.yml` as its trusted publisher on npmjs.com (package settings, Trusted publishing, GitHub Actions); a new published package needs one too. The repository has no npm secret. To add the trusted publisher to a new package (it must exist on npm first, so publish its first version by hand), run `npm trust github <package> --repo 0snug0/helenite-extras --file release.yml --allow-publish` while logged in to npm with 2FA. Once they are on npm, a second job waits for the registry to serve the version, scaffolds the `app-vite`, `app-docs`, `app-site` and `plugin` templates at that version and installs and builds each from npm (`scripts/release-scaffold-check.sh`), so a release whose packages a new project cannot use shows as a failed run. Releases are made one at a time, but that job runs outside the queue, so it holds up no later release. Publishing comes after the GitHub release, so a failed publish never leaves a tag without its release.

Helenite's packaging does not wait for a release: `pnpm package` in the app's repository builds what it ships (the skills, the design-system stylesheet, `create-helenite`) from the commit its `extras` submodule is on, which must be on this repository's main. The plugin browser and npm use the releases.

To try a release locally: `pnpm build:release`, then `node scripts/release-artifact.mjs --version 0.0.0-local` (it writes `out/release/`).
