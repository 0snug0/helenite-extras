---
helenite-app: 1
id: helenite-site
name: "Helenite Site"
version: 0.1.0
description: "Helenite's own website: what it is, what it does and where to get it."
stack: { framework: preact, style: none, designSystem: none }
theme: inherit
# A website: it reads no note, writes nothing, uses no network or secret. Every page is built into view.js.
views:
  - id: main
    title: "Helenite Site"
    icon: globe
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
---
# Helenite Site

Helenite's own website, in three pages: Home (what Helenite is, its four groups of features and three questions), Features (each group and what is in it) and Download.

It is an `app-site` project (`create-helenite --template app-site`). The pages are in `packages/helenite-site-app/content` of helenite-extras: `site.json` names the site, its logo, its pages and the bar's **Get Helenite** button; each page is an `.mdx` file. Edit them there, never this folder. `pnpm --filter @helenite/helenite-site-app build` writes `view.js`, `view.css` and this `app.md`; `build:web` writes the same pages as a static website into the package's `web/`, for any static host. The app asks for nothing: it reads no note, writes nothing, and uses no network or secret.

Each page is a screen of its own, so the tab's Back and Forward buttons walk them, and a note can embed one:

```helenite-app helenite-site page=features
```
