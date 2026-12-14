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
| `../../docs/site/` | The words: a folder per tab (`start`, `write`, `agents`, `ship`, `build` with `community`, `reference`), a page per feature, and the screenshots in `images/` (WebP, at most 150 KB each). A tab's `short` is its name in a narrow pane. `test/content.test.js` checks the pages, their links and their images |
| `src/App.jsx` | The route (`{ page: "<docs.json path>" }`) and the width, handed to the renderer |
| `vite.adapter.mjs` | The docs build (`vite.docs.mjs` of the template) pointed at `docs/site`, shared by the build and the tests |

On the web the app is published like any other, at its `name.helenite.app` address (Settings, Publishing).
