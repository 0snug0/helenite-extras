# Helenite Docs (source)

The source of the Helenite features guide. The pages are in [`docs/site`](../../docs/site) in [Mintlify](https://mintlify.com)'s format: `docs.json` lists the tabs, groups and pages, and each page is an `.mdx` file. This package draws them with the renderer of `create-helenite --template app-docs` (`packages/create-helenite/templates/app-docs`, used in place, not copied) and Vite builds them into `Apps/Helenite Docs` (`view.js`, `view.css`, a copy of `app.md`), which Helenite loads from `extras/Apps`. Edit the pages and this package, never the built files.

```
pnpm install                                          # once, from helenite-extras
pnpm --filter @helenite/helenite-docs-app build       # the vault app
pnpm --filter @helenite/helenite-docs-app test        # the app in happy-dom, the template build, and that the app builds
pnpm --filter @helenite/helenite-docs-app mint        # optional: preview docs/site in Mintlify itself (npx mint dev, needs the network)
```

| Path | What |
| --- | --- |
| `../../docs/site/` | The words: five tabs (`start` with `help`, `write`, `agents`, `ship`, `build`), each with an `index.mdx` overview and a page per feature, in groups. A tab's `short` is its name in a narrow pane; `redirects` keep a moved page's old path working. Screenshots are in `images/<tab>/` (light theme, 1200px wide at most, under 120 KB each: they are built into `view.js`) |
| `src/App.jsx` | The route (`{ page: "<docs.json path>" }`, `at` for a heading, `q` for a search) and the width (with `xwide` from 1040px), handed to the renderer |
| `vite.adapter.mjs` | The docs build (`vite.docs.mjs` of the template) pointed at `docs/site`, shared by the build and the tests |

A feature page has six parts, in this order: what it is (the opening paragraph), `## Open it`, a heading per task, `## Settings`, `## Limits` and `## Related`. The tests fail on a page with fewer than three headings, on an empty section and on a link to a page or a heading that is not there (the build warns about the same links).

The reader's search, "On this page" and "Linked from" come from the renderer and an index made at build time (`vite.docs-index.mjs` of the template).

On the web the app is published like any other, at its `name.helenite.app` address (Settings, Publishing).
