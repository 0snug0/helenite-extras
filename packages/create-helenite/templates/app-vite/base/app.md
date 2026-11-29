---
helenite-app: 1
id: {{id}}
name: {{nameYaml}}
version: 0.1.0
description: "A starter app built with Vite: it lists the notes it is allowed to read."
theme: inherit
views:
  - id: main
    title: {{nameYaml}}
    icon: app-window
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
vault: { read: ["**/*.md"], write: [] }
---
# {{name}}

A Helenite vault app made by create-helenite (`--template app-vite`). `view.js` and `view.css` are built from `src/` by Vite (`npm run build`); do not edit them by hand. Narrow `vault.read` above to the folders the app really needs.

## Back and Forward

The app must work with the tab's Back and Forward buttons. Show every screen (a section, an opened item, a step) through the route, never through component state alone: `const [{ tab }, go] = useRoute({ tab: "recent" })` in Preact, `watchRoute(defaults, draw)` and `go(next)` in vanilla. Route values are short ids (no spaces). Before calling a change done, click through the screens, then walk back and forward with the buttons.

```helenite-app {{id}}
```
