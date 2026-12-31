# The platform for project apps

Project apps are built with **Vite**, with Preact as the framework. This page records why, so the question is settled in one place (HELENITE-532).

## What any platform has to produce

A project app is three files: `view.js` (one ES module, everything bundled in), `view.css` and `app.md`. A sandboxed frame loads them with `connect-src 'none'` and runs scripts only from the app's own origin. Every screen goes through the route (`api.view.page`), so the tab's Back and Forward buttons work. A website-style app also wants a second output: plain HTML that search engines can read and any static host can serve.

## The comparison

| Platform | Frame output (`view.js`, `view.css`, `app.md`) | Static web export | Size of a starter | Agent ergonomics | build into the project app's build/ folder, ui-kit, theme variables |
|---|---|---|---|---|---|
| **Vite 8** + Preact (chosen) | Native: library mode, one module, no chunks | `npm run build:web` (app-site, app-docs): each route drawn at build time | ~20 KB gz with ui-kit | One config, adapters as folders, React's API | Already work |
| Astro | Fights it: it makes HTML pages with island chunks. One module means bypassing Astro and calling Vite | Native: its main strength | Small per page | New `.astro` syntax, two ways to do each thing | ui-kit only inside islands. building into the project app's build/ folder needs a custom integration |
| Next.js / Remix (static export) | Fights it: multi-file chunks, its own router and runtime | Native | 80 to 100 KB gz of React runtime | Familiar, but most of the API (server, data loading) does not apply | Its router fights `useRoute` and the tab's Back and Forward buttons |
| SvelteKit, SolidStart | Same as Next: an app shell and chunks | Native (adapter-static) | Small | Agents write Svelte and Solid less reliably than React-style code | The ui-kit glue (`Part`) written again per framework |
| Vite + React, Svelte or Solid (new adapters) | Native: one more adapter folder | Same as Preact | React adds ~40 KB. Svelte and Solid are small | Fine | Each adapter needs its own `src/helenite/` bindings and `Part` |

Vite is already the build tool underneath Astro and SvelteKit. What those frameworks add, page routing and HTML output, conflicts with the single-module frame. Helenite needed two things on top of Vite instead: a starter shaped like a website, and a step that turns the same build into static HTML.

## Decisions

1. **Vite stays the platform.** Astro, Next/Remix and SvelteKit all fight the single-module frame and the tab's Back and Forward buttons.
2. **No new framework adapter.** Preact already offers React's API at a fraction of React's size. Svelte and Solid would each need the `Part` glue and their own `src/helenite/` bindings. Adding an adapter stays cheap: it is a folder under `templates/app-vite/adapters/`.
3. **Web export only for content apps.** `npm run build:web` exists for `app-site` and `app-docs`, whose pages need no project data. An `app-vite` app reads notes, so drawing it at build time would show an empty app.

## The web export

`npm run build:web` runs `vite build`, then `scripts/build-web.mjs`. That script mounts the built `view.js` in jsdom with the web shim's `api` (`src/web/web.js`) for each page, and writes `web/` in the project, never in the project:

- `index.html` for each page (`/`, `/pricing/`, ...), holding the page already drawn, so it reads without script and can be indexed. Buttons that go to a page (`data-href`) are written as plain links.
- `view.js` and `view.css` (the files the project gets), and `web.js`, which mounts the app live over the drawn page. The route follows the address bar through `history`, `openUrl` opens a link, `store` is `localStorage` (at a Helenite address the app runs in a sealed frame, which has neither: the shim then asks the page around it, by the messages in Helenite's `packages/relay-protocol/README.md`), and there are no notes, unless a `data.json` note copy sits beside it (a hosted project app): `vault.read`, `vault.list` and `notes.query` then answer from it, and writes are refused. `api.db` and `api.visitor()` come from the page around that frame too, and only from there ([Database, Online](vault-apps.md#online)).
- The shim's source is in parts, `packages/create-helenite/web-shim/`, which `node scripts/web-shim.mjs` joins into that one `web.js`. Edit a part, never `web.js`.
- `helenite.css`: the design system, the base theme's variables, the menu and a page base. Light or dark follows the visitor's system (`prefers-color-scheme`), in this file only, so the app's own CSS still uses theme variables alone.
- Lucide icons beyond ui-kit's own set come from the `lucide` package at build time and are embedded in each page.

Pages are drawn by mounting the real app, not with `preact-render-to-string`, because ui-kit parts draw in layout effects that server rendering skips.
