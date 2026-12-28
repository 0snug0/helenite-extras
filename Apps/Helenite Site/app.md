---
helenite-app: 1
id: helenite-site
name: "Helenite Site"
version: 0.1.0
description: "Helenite's own website: what it is, what it does, what changed and where to get it."
stack: { framework: preact, style: none, designSystem: none }
theme: inherit
# The Library and Docs tabs, the cards' icons and the changelog's links open these two apps.
uses:
  opens: [community-hub, helenite-docs]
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

Helenite's own website: Home (the hero with the intro video, four showcases, eight use cases and a call to action), Demo (a clickable, scripted walkthrough: file a ticket, pick one of three designs, use the reading list app it "builds"; nothing talks to an agent), Features (each group beside its demo, with what is in it), Changelog and Download (Get Helenite). `build` in `content/site.json` is the address of a public build. While it is empty, Home leads with **Try the demo**, the bar's **Get Helenite** is quiet, and the Get Helenite page offers the demo and the docs above four questions; with an address the buttons say **Get Helenite** and the page gets **Download**. The changelog narrows to Plan, Agents, Build or Write (`area` in the route), its links open Helenite Docs, and Home names its newest change. The bar's **Library** and **Docs** tabs open the Community Hub and Helenite Docs apps; each feature card's icon and each "Read more" on Features opens the docs at its page, and "Read more" on Home scrolls to its section.

It is an `app-site` project (`create-helenite --template app-site`). The pages are in `packages/helenite-site-app/content` of helenite-extras: `site.json` names the site, its logo, its tabs and the bar's **Get Helenite** button; each page is an `.mdx` file. Edit them there, never this folder. The site's own sections (`<Opening>`, `<Video>`, `<Demo>`, `<Showcase>`, `<Changelog>`) are in `src/extra/`, the Demo page's `<Simulator>` in `src/sim/`, and the demos come from `packages/demos`. The intro video is made in `packages/intro-video`; its poster is built in, and the file is on the project's GitHub Pages site: it plays in place on the web, and opens in a browser tab from Helenite. The Changelog page shows the entries of the docs' changelog, `docs/site/start/changelog.mdx`, and says "Nothing to report yet." while there are none. Each line there starts with its area in bold (`**Plan.**`).

`pnpm --filter @helenite/helenite-site-app build` writes `view.js`, `view.css` and this `app.md`; `build:web` writes the same pages as a static website into the package's `web/`, for any static host, with the docs export under `/docs/` and the library export under `/library/` when those have been built. The app reads no note, writes nothing, and uses no network or secret. It asks only to open Community Hub and Helenite Docs (`uses.opens`), so Helenite asks you to allow it once.

Two looks are built. Look A is the default; `look=b` in the route shows look B, with the hero left-aligned beside the video and the showcases as alternating bands. Only Home and Features differ.

Each page is a screen of its own, so the tab's Back and Forward buttons walk them, and a note can embed one:

```helenite-app helenite-site page=features
```

```helenite-app helenite-site look=b
```
