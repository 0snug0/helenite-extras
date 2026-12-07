# Helenite Docs (source)

The source of the Helenite features guide. It is one app with two targets:

- **A vault app.** Vite builds `src/` into `Apps/Helenite Docs` (`view.js`, `view.css`, a copy of `app.md`), which Helenite loads from `extras/Apps`. Edit here, never the built files.
- **A static web page.** `web/` supplies a browser `api` and builds the same `src/main.jsx` into `dist-web/` (`index.html`, one JS and one CSS file, the logos). This is the local foundation for publishing apps as websites.

```
pnpm install                                          # once, from helenite-extras
pnpm --filter @helenite/helenite-docs-app build       # the vault app
pnpm --filter @helenite/helenite-docs-app web         # build the page, serve it on localhost and open it
pnpm --filter @helenite/helenite-docs-app build:web   # build dist-web/ only
pnpm --filter @helenite/helenite-docs-app test        # the app and the shim in happy-dom
```

| Path | What |
| --- | --- |
| `src/content/` | The words: one module per group (`write`, `agents`, `ship`, `build`). Claims name only what exists; anything not shipped is marked `planned` |
| `src/App.jsx`, `src/pages/` | The nav tabs, a group's cards, a feature's page. The screen is the route (`page`, `feature`) |
| `web/shim.js` | The browser `api`: route in the URL hash, `localStorage` store, `openUrl` in a new tab, a notice for vault-only calls. It imports no app |
| `web/theme.js`, `web/main.js`, `web/web.css` | Light and dark (the base theme's own classes), the header, the page |
| `web/build.mjs` | Builds the base theme CSS and the page; `--serve` previews it |
| `web/vendor/app-base.css` | A copy of the app frame's base rules (`packages/apps-runtime/src/sandbox/app-base.css`) |
