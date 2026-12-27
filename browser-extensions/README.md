# browser-extensions

Home for the browser extensions that go with Helenite. Each extension gets its own folder here, for example `browser-extensions/<name>/`, with its own `manifest.json` and build setup.

An extension with a `package.json` here is a pnpm workspace package (`browser-extensions/*` in `pnpm-workspace.yaml`).

## Extensions

- [`usage-tracker`](usage-tracker/README.md): records website usage into a project folder for the Website usage plugin. It is a pnpm workspace package (`browser-extensions/*`).
- `cf-autoclicker`: a single script with no build.
