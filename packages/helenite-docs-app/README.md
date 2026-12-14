# Helenite Docs (source)

The source of the Helenite features guide. The pages are in [`docs/site`](../../docs/site) in [Mintlify](https://mintlify.com)'s format: `docs.json` lists the tabs, groups and pages, and each page is an `.mdx` file. This package draws them with the renderer of `create-helenite --template app-docs` (`packages/create-helenite/templates/app-docs`, used in place, not copied) and Vite builds them into `Apps/Helenite Docs` (`view.js`, `view.css`, a copy of `app.md`), which Helenite loads from `extras/Apps`. Edit the pages and this package, never the built files.

```
pnpm install                                          # once, from helenite-extras
pnpm --filter @helenite/helenite-docs-app build       # the vault app
pnpm --filter @helenite/helenite-docs-app build:web   # the same pages as a static website, in web/ (not committed)
pnpm --filter @helenite/helenite-docs-app test        # the app in happy-dom, both layouts, search, the template build and the web export
pnpm --filter @helenite/helenite-docs-app mint        # optional: preview docs/site in Mintlify itself (npx mint dev, needs the network)
```

| Path | What |
| --- | --- |
| `../../docs/site/` | The words: a folder per tab (`start`, `write`, `agents`, `ship`, `build` with `community`, `reference`), a page per feature, and the screenshots in `images/` (WebP, at most 150 KB each). A tab's `short` is its name in a narrow pane. `test/content.test.js` checks the pages, their links and their images |
| `src/App.jsx` | The route (`{ page, section, layout }`) and the width, handed to the renderer, with what Helenite Docs adds: `<Demo name>` (the product demos of `@helenite/demos`) and the "Compare layout" button |
| `vite.adapter.mjs` | The docs build (`vite.docs.mjs` of the template) pointed at `docs/site`, shared by the build and the tests. `EXTRA` names the components the app adds |
| `scripts/` | `build:web`: `web-shim.mjs` writes the web shim and stylesheet into `src/web/` (not committed), then `build-web.mjs` (the template's, kept identical by a test) draws every page into `web/`. `helenite.json` tells it where the build and the pages are |

The renderer (in the template) draws a bar (the tabs, search), the contents beside the page, breadcrumbs, the page, and "On this page". Search reads an index the build makes from every page's title, headings and text. A heading has an id, and the route's `section` names one, so a jump is a step for Back and Forward.

**Layout B** is a comparison layout: no tabs, the whole contents in one sidebar with search on top. Open it with the "Compare layout" button (the two-columns icon after the search box), or with `layout=b` in the route: `helenite-app helenite-docs layout=b` in a note, `?layout=b` on the web. It stays from page to page; the same button goes back to A, the default.

On the web: `build:web` writes `web/`, and the site's export (`pnpm --filter @helenite/helenite-site-app build:web`) copies it to `/docs/`.
