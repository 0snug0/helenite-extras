---
helenite-app: 1
id: {{id}}
name: {{nameYaml}}
version: 0.1.0
description: {{descriptionYaml}}
theme: inherit
views:
  - id: main
    title: {{nameYaml}}
    icon: app-window
    entry: view.js
    style: view.css
    placement: [tab, embed, sidebar]
database: true
---
# {{name}}

A Helenite vault app made by create-helenite (`--template app-vite`). `build/view.js` and `build/view.css` are built from `src/` by Vite (`npm run build`, or Reload in Helenite); do not edit them by hand. `build/` and `node_modules/` are git-ignored.

## Data

The app keeps its data in a database of its own (`database: true`): the tables are made by the numbered files in `migrations/`, and all the SQL is in `src/data/`, one file for each kind of record. Screens call those functions and never hold SQL. To change a table, add `migrations/0002-….sql`; never edit a file that has run where there is data. Run `npm run check:db` after each change: it tries the tables and every statement on SQLite and Postgres.

## Back and Forward

The app must work with the tab's Back and Forward buttons. Show every screen (a section, an opened item, a step) through the route, never through component state alone: `const [{ tab }, go] = useRoute({ tab: "recent" })` in Preact, `watchRoute(defaults, draw)` and `go(next)` in vanilla. Route values are short ids (no spaces). Before calling a change done, click through the screens, then walk back and forward with the buttons.

```helenite-app {{id}}
```
