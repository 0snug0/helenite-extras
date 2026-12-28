---
helenite-app: 1
id: {{id}}
name: {{nameYaml}}
version: 0.1.0
description: {{descriptionYaml}}
theme: inherit
# A docs site: it reads no note, writes nothing, uses no network or secret. Every page is built into view.js.
views:
  - id: main
    title: {{nameYaml}}
    icon: book-open
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
---
# {{name}}

A docs site made by create-helenite (`--template app-docs`). The pages are in `content/`, in Mintlify's format: `docs.json` lists the tabs, groups and pages, and each page is an `.mdx` file. `npm run build` draws them with Helenite's design-system parts into `build/view.js` and `build/view.css` (git-ignored; Reload in Helenite builds it too); `npm run dev` rebuilds on every save and Helenite reloads the app. Do not edit the built files.

- Supported components: `Note`, `Info`, `Tip`, `Warning`, `Check`, `Danger`, `Card`, `CardGroup`, `Columns`, `Tabs`, `Accordion`, `Steps`, `Frame`, `CodeGroup` and code fences. Any other component shows "<Name> is not shown in Helenite" and the build warns.
- Images are built into `view.js`: the build warns over 300 KB and fails over 2 MB.
- The layout is a docs site's: the contents beside the page (their groups fold), breadcrumbs, and "On this page" for a page with two headings or more. In a narrow pane the bar's Contents button opens the contents.
- Search is built in: the box at the top, or `/`. The results take the page's place. It reads an index of every page's title, headings and text made by the build, so it needs no network. A page's frontmatter may add `keywords`, the other words people search it by (`keywords: ["dark mode", "theme"]`). Down goes from the box into the results, and Enter opens the first.
- Each page is a screen of its own, and so are a jump to a heading and a search, so the tab's Back and Forward buttons walk them. A note can embed a page by its path in `docs.json` (`page=quickstart`, and `at=<heading id>` for a heading).
- Links to a heading (`/page#heading`) work, and "Linked from" lists the pages that link to the one you read. `redirects` in `docs.json` keep a moved page's old path working. The build warns about a link that leads nowhere.
- To put it on the web, publish the app (Settings, Publishing): it opens at its `name.helenite.app` address with the same pages.
- `npm run mint` previews the same folder in Mintlify itself (`npx mint dev`, needs the network the first time).

```helenite-app {{id}}
```
