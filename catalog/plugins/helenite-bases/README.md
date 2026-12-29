# Bases

Tables and boards you can edit, over your notes or over an online database of your own.

- **Over notes** (`.base`, Obsidian's format): each row is a note, each column a property. A change in a cell is written to that one property. Nothing leaves your computer.
- **Online** (`.table`): the rows are in a D1 database in your own Cloudflare account, so your other computers see them too. The file holds the columns and views, no rows and no token.

Sort on a heading, filter by any word, pick the columns, group a board, and save a CSV. An online base also takes a CSV in.

## What it reads of a `.base` file

`table` and `kanban` views with their columns, sort, group, limit and widths, and simple filters: `==`, `!=`, `<`, `>`, `contains`, `containsAny`, `containsAll`, `startsWith`, `endsWith`, `isEmpty`, `file.hasTag`, `file.inFolder`, `file.hasProperty`, with `and`, `or` and `not`. Formulas, summaries, other views and other filters stay in the file as they are, and a line at the top names them.

## The online part

- Turn the plugin on for all projects: the token is used by an account type, which loads for all of them.
- The token needs one permission, **Account: D1, Edit**. It is kept in the keychain. `src/token.ts` lists the only requests that go out with it.
- All bases of an account share one database, `helenite-bases`, a table each. Each row has a version, so an edit of a row that changed meanwhile is refused and shows both values.
- Without a connection the last rows show, to read only, with their time.

## Code

`src/store/rows.ts` is the one interface the view knows. `notes.ts` and `d1.ts` are the two stores behind it; another backend, such as Supabase, is a third.

`pnpm test` runs the queries on Node's own SQLite, and `pnpm test:d1` runs them in Cloudflare's D1 on this computer, with no account.
