---
helenite-app: 1
id: helenite-docs
name: "Helenite Docs"
version: 0.1.0
description: "What Helenite does, in four groups: a markdown workspace, agents, planning and shipping tools, and sandboxed apps."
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

- **Write**: the markdown workspace, vaults and Home, files, properties and boards, import.
- **Agents**: the AI Harness, session notes, interactive questions, the IDE and MCP bridge, reusable agents, subagents and the inbox.
- **Plan and ship**: the Work Queue, interactive design docs, the web browser, the Git manager, accounts, usage and local models.
- **Build apps**: micro-apps, connectors, the design system, `create-helenite`, publishing at a `name.helenite.app` address, and the build loop (scaffold, change by chat with Claude Code, open at its address).

The first page opens with why: the problem Helenite answers, how it is like Obsidian and like VS Code, and the build loop.

Each group is a page of cards and each card opens its own page. Every one is a screen of its own: the tab's Back and Forward buttons walk them, and a note can link to any of them.

This folder is a build: the source is `packages/helenite-docs-app` in helenite-extras (Preact, built by Vite with `@helenite/ui-kit`). `pnpm --filter @helenite/helenite-docs-app build` writes `view.js`, `view.css` and this `app.md`. The same source also builds a static web page (`pnpm --filter @helenite/helenite-docs-app web`), which is the foundation for publishing apps as websites. The app asks for nothing: it reads no note, writes nothing, and uses no network or secret.

```helenite-app helenite-docs page=agents
```

```helenite-app helenite-docs page=agents feature=reusable
```
