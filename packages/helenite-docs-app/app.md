---
helenite-app: 1
id: helenite-docs
name: "Helenite Docs"
version: 0.3.0
description: "How to use Helenite, in five tabs: getting started, the markdown workspace, agents, planning and shipping, and building apps and plugins."
theme: inherit
# A guide: it reads no note, writes nothing, uses no network or secret.
views:
  - id: main
    title: "Helenite Docs"
    icon: book-open
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
---
# Helenite Docs

A guide to Helenite's features for people who have not used it yet and people who have.

- **Get started**: install, create a vault, a first note, links, a first agent session, bringing an Obsidian vault, and help: troubleshooting, logs and what differs from Obsidian.
- **Write**: the user interface, editing and formatting, linking, files and folders, and every built-in plugin and setting.
- **Agents**: sessions (chat, the AI Harness, the terminal, providers, session notes), working with an agent (questions, the inbox, the MCP bridge, permissions, setup), agents that run themselves, and local models.
- **Plan and ship**: the Work Queue from a ticket to a merge, interactive design docs, the web browser, the Git manager, accounts and usage.
- **Build**: apps (the manifest, the `api`, connectors, jobs), plugins and themes (the plugin API, Plugin Studio, the design system and its check), and sharing (publishing, access, the Community Hub, phones).

Search every page from the box at the top (or press `/`): the results take the page's place. Each tab lists its pages beside the page you read, in groups that fold, with breadcrumbs above the page; in a narrow pane the bar's Contents button opens the whole contents. A page lists its headings under "On this page" and the pages that link to it under "Linked from", and Previous and Next walk all pages in order. Every page, heading jump and search is a screen of its own: the tab's Back and Forward buttons walk them, and a note can embed a page by its path, as below. Click a picture to see it large, and a section's link button copies a block that shows that section in a note. `layout=b` shows the comparison layout (no tabs, everything in one sidebar). "New in the docs", the last button, lists the pages and headings added since you last looked, and dots mark those pages in the contents; what you have read is kept in the app's own store, per project. Embeds and the website have no such button. Older embeds by group and feature (`page=agents feature=reusable`) and a moved page's old path (`page=ship/local`) open the same page.

The pages are written in Mintlify's format, in `docs/site` of helenite-extras (`docs.json` and one `.mdx` per page): edit them there, never this folder. `packages/helenite-docs-app` builds them with the renderer of `create-helenite --template app-docs` (`pnpm --filter @helenite/helenite-docs-app build` writes `view.js`, `view.css` and this `app.md`). `pnpm --filter @helenite/helenite-docs-app build:web` exports the same pages as a static website into the package's `web/` (the site's export copies it to `/docs/`). The app asks for nothing: it reads no note, writes nothing, and uses no network or secret.

```helenite-app helenite-docs page=agents/index
```

```helenite-app helenite-docs page=agents/reusable
```
