# Plugin Studio (source)

The source of the Plugin Studio vault app. Vite builds `src/` into `Apps/Plugin Studio` (`view.js`, `view.css`, and a copy of `app.md`), which is what Helenite loads. Edit here, never the files in `Apps/Plugin Studio`.

```
pnpm install                                     # once, from helenite-extras
pnpm --filter @helenite/plugin-studio build      # or `pnpm build` in this folder; `pnpm watch` rebuilds on change
pnpm --filter @helenite/plugin-studio test       # the app in happy-dom: pages, Back and Forward, the Create steps, Check
node scripts/plugin-studio-docs.mjs              # after changing docs/dev, docs/design-system or the base theme
```

`test/plugin-studio.test.mjs` fails while the generated files are stale, and checks the build once `pnpm build` has made it (the build is not in git: CI builds it into each release).

## Layout

| Path | What |
| --- | --- |
| `app.md` | The manifest and the app's own docs; the build copies it into the app folder |
| `vite.config.mjs`, `vite.adapter.mjs` | create-helenite's app-vite config (Preact adapter), writing into `../../Apps/Plugin Studio` |
| `src/App.jsx` | The nav tabs and the four pages. The screen is the route (`page` plus each page's keys), so Back and Forward walk every page, guide, kind of example, form step and checked project |
| `src/kit.jsx` | The glue to `@helenite/ui-kit`: `<Kit draw deps>` draws parts into the page, `useStored` keeps a value in `api.store` |
| `src/pages/*.jsx` | Guides, Examples, Create (a form in steps) and Check; their drawing helpers are in `src/pages/create/` and `src/pages/check/` |
| `src/create/` | What Create makes, with no DOM: `model.js` (the form, its steps and checks), `commands.js` (create-helenite and the build), `brief.js` (the agent's brief, the helenite-plugin-creator rows for a plugin) |
| `src/check/` | The design-system rules. `scripts/design-check.mjs` runs the same modules from a terminal |
| `src/docs/` | The guides (`docs.js`, generated), where their links go, and how their blocks are drawn |
| `src/helenite/` | The app-vite template's adapter (`useRoute`, `useApi`) and core; shared, do not fork |

Every control and box is a `@helenite/ui-kit` part, imported from the package and bundled by Vite (no local copy). `src/style.css` holds layout only, with theme variables.
