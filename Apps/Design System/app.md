---
helenite-app: 1
id: design-system
name: "Design System"
version: 0.6.0
description: "The Helenite design system: every component live with code you can edit and run, and the theme's tokens."
theme: inherit
code: true
views:
  - id: main
    title: "Design System"
    icon: palette
    entry: view.js
    style: ui-kit.css
    placement: [tab, embed, sidebar]
---
# Design System

Pages:

- **Components**: every ui-kit part live, above the code that draws it. Edit the code and press Run (or ⌘/Ctrl+Enter) to draw the preview with it; errors show in the preview, and Reset brings the original back. Edits last while the app is open. `code: true` is what lets the app run edited code, so Helenite asks you to allow it.
- **Tokens**: the CSS variables of the current theme (colours, spacing, radius, type, shadows), read live.

`view.js` draws the two tabs; each page is `pages/<id>/index.js`. `sections.js` holds the component demos (the Settings gallery's, adapted for a frame, and ui-kit's own parts); it is generated, as are `vendor/ui-kit.js` and `ui-kit.css` (see [README](README.md)). The app has no CSS of its own (`ui-kit.css` is ui-kit's, unchanged): if it needs a look no part has, add the part to the design system.

Link to a page or a component from a note:

```helenite-app design-system page=tokens
```

```helenite-app design-system section=boards
```
