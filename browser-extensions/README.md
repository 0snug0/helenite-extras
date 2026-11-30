# browser-extensions

Home for the browser extensions that go with Helenite. Each extension gets its own folder here, for example `browser-extensions/<name>/`, with its own `manifest.json` and build setup.

This folder is not a pnpm workspace package yet. Add a `package.json` to an extension folder and list it in `pnpm-workspace.yaml` once it needs its own dependencies or build.
