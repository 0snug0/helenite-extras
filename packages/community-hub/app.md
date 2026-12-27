---
helenite-app: 1
id: community-hub
name: "Community Hub"
version: 0.1.0
description: "Browse the Helenite plugins, project apps and themes in the registry, and see what each one asks for before you install it."
theme: inherit
# The Hub's list (index.json) and screenshots come from the registry's own site. No note is read or written.
net: ["https://0snug0.github.io"]
views:
  - id: main
    title: "Community Hub"
    icon: store
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
---
# Community Hub

The plugins, vault apps and themes listed in the Helenite registry. Search them, filter by kind, category and badge, and open one to see what it can do, what the automated checks found, how it is maintained and how to install it.

- **Official** lives in the helenite-extras repository, **Verified** is a version the maintainer reviewed, **Community** passed the automated checks. There is no score, and "detected" never means "safe".
- The list is `index.json` from <https://0snug0.github.io/helenite-extras/>, rebuilt on every merge and nightly. The same app is that website.
- The app reads no note, writes nothing and holds no secret. It only reaches `https://0snug0.github.io`.

This folder is a build: the source is `packages/community-hub` in helenite-extras, and `pnpm --filter @helenite/community-hub build` writes `view.js`, `view.css` and this `app.md`.

Link to an entry from a note:

```helenite-app community-hub page=entry id=media
```
