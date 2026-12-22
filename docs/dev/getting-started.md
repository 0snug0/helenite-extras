# Hello world in 5 minutes

## Start from an idea

You do not have to know what to make. In any vault, open a chat and type what you want, such as "I want to track my movies". Your agent recommends a plugin, a vault app or a theme and says why, asks a few questions, draws it in a note under `Designs/`, and builds it once you approve. The **Plugin Studio** app offers the same: on its Create page, keep **Not sure yet**.

To write a plugin yourself, carry on below.

## A plugin by hand

This page takes you from nothing to a working Helenite plugin: scaffold it, build it, put it in a scratch Helenite and turn it on. It assumes you know how Obsidian plugins work.

The `sh` blocks on this page are run, in order, by the app's `plugins/core-build/test/create-helenite.test.ts`, so they stay correct. (The test starts no app: it loads the plugin into the test harness instead, and links `npm install`'s packages from the repository instead of downloading them.)

The **Plugin Studio** app does the scaffolding from a form: its Create page makes a plugin, a vault app or a theme, by handing your agent a brief or showing the command to run.

## Before you start

You need Node 22 or later, npm, and a Helenite app checkout (cloned with `--recursive`, so `extras/` holds this repository) where `pnpm install` has run. To run the dev build, Electron needs its binary (`node node_modules/electron/install.js` in `apps/desktop` if `electron` says it is missing); in a fresh checkout, also build the terminal helpers once: `node packages/pty-host/scripts/build.mjs` and `node packages/agent-bridge/scripts/build.mjs`.

Run everything below in one terminal, starting at the root of the app checkout. The commands name the scaffolder as `packages/create-helenite/bin.mjs`, its path inside this repository; from the app root that is `extras/packages/create-helenite/bin.mjs`, so add the `extras/` prefix there.

## 1. Scaffold the plugin

```sh
HELENITE=$PWD
node packages/create-helenite/bin.mjs ~/hello-helenite --template plugin --name "Hello Helenite"
```

This writes `~/hello-helenite` with a manifest, `src/main.ts`, a test, a build script and a `package.json` that depends on `@helenite/types` (the types of the `helenite` module) from npm, at the latest released version. `npm update @helenite/types` takes newer types. The plugin's id, `hello-helenite`, is made from the name; pass `--id` to choose another. create-helenite refuses a folder that is not empty.

## 2. Build and test it

```sh
cd ~/hello-helenite
npm install
npm run build
npm run typecheck
npm test
```

`npm run build` writes `dist/main.js`, `dist/manifest.json` and `dist/styles.css`. `dist/` is the whole plugin.

## 3. Start a scratch Helenite

```sh
pnpm --dir "$HELENITE/apps/desktop" start --user-data="$HOME/.helenite-dev"
```

This is the dev build. It runs on throwaway copies of the repository's fixture vaults in `apps/desktop/.dev-vaults`, with your folder at `apps/desktop/.dev-vaults/user`, and keeps its app data in `~/.helenite-dev`. Your real folder (`~/.helenite`) and vaults are not touched. It makes `.dev-vaults` the first time; quit it once the window is up.

## 4. Install the plugin into your folder

```sh
PLUGIN_DIR="$HELENITE/apps/desktop/.dev-vaults/user/plugins/hello-helenite"
mkdir -p "$PLUGIN_DIR"
cp dist/* "$PLUGIN_DIR/"
```

Your plugins live in `~/.helenite/plugins/<id>/` (in the dev build, `apps/desktop/.dev-vaults/user/plugins/<id>/`), and every vault can use them. A plugin for one vault only goes in `<vault>/.helenite/plugins/<id>/`.

## 5. Turn it on

```sh
pnpm --dir "$HELENITE/apps/desktop" start --user-data="$HOME/.helenite-dev"
```

In a vault window:

1. Open Settings (`Cmd+,`), choose **You** at the top of the sidebar, then **Plugins**. "Hello Helenite" is under **Community**.
2. Switch it on. That is your yes to it: a plugin that declares no `permissions` runs with full access (see [plugins.md](./plugins.md#permissions)). Until then, Helenite says that a setting asks for more access, because the plugin is new.
3. Open the command palette (`Cmd+P`) and run **Hello Helenite: Say hello**. A notice says "Hello from Hello Helenite!".
4. Click the smiley icon in the left rail. A form asks for a greeting; **Add greeting** saves it.
5. In Settings, **Plugins**, the arrow button on the Hello Helenite row opens its settings page in the vault window: a General section with a toggle and a **Greetings** row. The row opens a sub-page with a table of greetings, a Delete button per row (it asks first) and an Add button.

## 6. Change it

Edit `src/main.ts`, then rebuild and copy:

```sh
npm run build
cp dist/* "$PLUGIN_DIR/"
```

Helenite reloads an enabled plugin when its `main.js`, `manifest.json` or `styles.css` changes, so there is no restart. A new plugin folder is only found at startup.

## Next

- [plugins.md](./plugins.md): the plugin lifecycle, manifest, settings tabs, commands, data and permissions.
- [design-system.md](./design-system.md): which `ui` part to use for what.
- [testing.md](./testing.md): testing beyond the template's unit test.
- The other templates: `--template theme` ([themes.md](./themes.md)), `--template app` and `--template app-pages` (an app with a nav bar and pages); see [vault-apps.md](./vault-apps.md).
