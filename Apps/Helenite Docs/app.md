---
helenite-app: 1
id: helenite-docs
name: "Helenite Docs"
version: 0.2.0
description: "How to use Helenite: a quickstart, the markdown workspace, agents, planning and shipping tools, building apps, and a reference."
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

- **Write**: the markdown workspace, vaults, files, properties and boards, import.
- **Agents**: the chat over Claude Code, the AI Harness, session notes, interactive questions, the IDE and MCP bridge, reusable agents, subagents and the inbox.
- **Plan and ship**: the Work Queue, interactive design docs, the web browser, the Git manager, accounts, usage and local models.
- **Build apps**: micro-apps, connectors, the design system, `create-helenite`, publishing at a `name.helenite.app` address, and the build loop.

The first page opens with why: the problem Helenite answers, how it is like Obsidian and like VS Code, and the build loop.

Each tab lists its pages beside the page you read (above it in a narrow pane), and Previous and Next walk them all in order. Every page is a screen of its own: the tab's Back and Forward buttons walk them, and a note can embed one by its path, as below. Older embeds by group and feature (`page=agents feature=reusable`) open the same page.

The pages are written in Mintlify's format, in `docs/site` of helenite-extras (`docs.json` and one `.mdx` per page): edit them there, never this folder. `packages/helenite-docs-app` builds them with the renderer of `create-helenite --template app-docs` (`pnpm --filter @helenite/helenite-docs-app build` writes `view.js`, `view.css` and this `app.md`). On the web the app is published like any other, at its `name.helenite.app` address. The app asks for nothing: it reads no note, writes nothing, and uses no network or secret.

```helenite-app helenite-docs page=agents/index
```

```helenite-app helenite-docs page=agents/reusable
```
