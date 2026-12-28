---
helenite-app: 1
id: {{id}}
name: {{nameYaml}}
version: 0.1.0
description: {{descriptionYaml}}
theme: inherit
# A website: it reads no note, writes nothing, uses no network or secret. Every page is built into view.js.
views:
  - id: main
    title: {{nameYaml}}
    icon: globe
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
---
# {{name}}

A website made by create-helenite (`--template app-site`). The pages are in `content/`: `site.json` names the site, lists its pages in order and holds the bar's button and the footer line; each page is an `.mdx` file. `npm run build` draws them with Helenite's design-system parts into `build/view.js` and `build/view.css` (git-ignored; Reload in Helenite builds it too); `npm run dev` rebuilds on every save and Helenite reloads the app. Do not edit the built files.

- Sections: `<Hero title lead action href secondary secondaryHref>`, `<Features>` of `<Feature icon title>`, `<Faq>` of `<Question title>`, `<Cta title action href>`, and `Note`, `Info`, `Tip`, `Warning`, `Check`, `Danger`. Plain Markdown between them is drawn as prose. Any other component shows "<Name> is not shown in Helenite" and the build warns.
- Links: `/pricing` opens a page and `/pricing#teams` its section with that id, `https://...` opens in the browser, `helenite://app/<id>` opens an app (`?page=guides/start` on the end, its page). List each app you link to under `uses:` / `opens: [<id>]` in this file, or Helenite refuses to open it.
- `<Feature href="..." label="...">` adds an open icon to a card, with `label` as its tooltip.
- The bar: every page in `site.json` is a tab, in order. `"tab": false` keeps a page out of the bar (the bar's button, or a link in a page, opens it). An entry with `"href"` and no `"page"` is a link among the tabs: `{ "title": "Docs", "href": "helenite://app/my-docs", "web": "/docs/" }` opens that app in Helenite and, in the web export, the address in `"web"`.
- Sections of your own: pass them to the renderer (`<Site components={{ Pricing }} />` in `src/App.jsx`) and name them in `vite.adapter.mjs` (`site({ components: ["Pricing"] })`). `tools` adds icon buttons to the bar and `look` a layout variant (the class `is-look-<look>`).
- Images are built into `view.js`: the build warns over 300 KB and fails over 2 MB.
- A logo: `"logo": "mark.svg"` in `site.json` (an image in `content/`, at most 100 KB) is drawn before the name in the bar; `"logoDark"` is shown instead in a dark theme, and on the web when the visitor's system is dark. `"favicon"` is the tab icon of the web export.
- Each page is a screen of its own, so the tab's Back and Forward buttons walk them, and a note can embed one (`page=pricing`).
- `npm run build:web` also writes the site as static HTML into `web/` (one `index.html` per page, readable without script), ready for any static host. Nothing of it goes into the vault.

```helenite-app {{id}}
```
