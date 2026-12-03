---
helenite-app: 1
id: design-system
name: "Design System"
version: 0.8.0
description: "The Helenite design system: every component live with code you can edit and run, and the theme's tokens."
theme: inherit
code: true
views:
  - id: main
    title: "Design System"
    icon: palette
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
---
# Design System

Pages:

- **Components**: every ui-kit part live on one page that scrolls, each above the code that draws it (open Code to see it). Beside the page, the Contents list follows the part in view: pick an entry to go to it. Its head folds it and Hide puts it away; in a narrow pane, or once hidden, it is a column of ticks that shows the whole list when you hover it or Tab into it. Edit the code and press Run (or ⌘/Ctrl+Enter) to draw the preview with it; errors show in the preview, and Reset brings the original back. Edits last while the app is open. `code: true` is what lets the app run edited code, so Helenite asks you to allow it.
- **Tokens**: the CSS variables of the current theme (colours, spacing, radius, type, shadows), read live.

The tab's Back and Forward buttons walk the pages and the components picked on them.

`view.js` and `view.css` are built by Vite from `packages/design-system-app` in helenite-extras; do not edit them. The demos come from Helenite's Settings gallery and `scripts/design-system-app/demos/` (see `README.md` beside this file in `Apps/Design System`). Every control is a ui-kit part, and the app's own CSS is layout only: if it needs a look no part has, add the part to the design system.

Link to a page or a component from a note:

```helenite-app design-system page=tokens
```

```helenite-app design-system section=boards
```
