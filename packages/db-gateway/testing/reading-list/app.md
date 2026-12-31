---
helenite-app: 1
id: reading-list
name: Reading List
version: 1.0.0
description: Books to read, in a database of its own. The sample app of api.db.
database: true
views:
  - { id: main, title: Reading List, icon: book-open, entry: view.js, style: view.css, placement: [tab, embed] }
---
# Reading List

Keeps books and ratings in `api.db`. The tests run its migrations and queries (`queries.js`) on SQLite and on Postgres.

To open it in Helenite, put a built copy of `@helenite/ui-kit` beside it as `ui-kit.js` (`apps/desktop/dist/e2e-ui-kit.js` after a dev build).
