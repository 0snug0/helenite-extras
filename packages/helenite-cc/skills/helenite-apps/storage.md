# Where an app keeps its data

You decide this. Do not ask the user about it: pick from the table, say it in one sentence of the design note, and build it.

| The data is | Keep it in |
| --- | --- |
| Things the app lists, filters, counts or links (most apps) | The app's database, `api.db` |
| Text the user writes and reads as a note, or notes that exist already | Notes, `api.notes` |
| A few settings, or what was open last | `api.store` |
| Already in Notion or another service the user names | That service, through a connector or `api.net` |
| Pictures and other files | Files in the project, with their path in a column |

An app can use two. A journal keeps its entries as notes, and a mood for each day is a property of the note. When two rows fit, ask who reads it: something the user would open and read as a page is a note, and a row in a list belongs in the database.

## Size

Build for one person, or a few friends or family. No sharding, queues, roles or caching layers. Build more only when the user says that more people will use it.

## What you may ask

- No question uses the words database, table, host or scale unless the user used them first.
- "Where does the information come from?" is about the source (typed in, notes that exist, a web service), so it may be asked. How it is stored is yours.
- A user who names a database or a host gets it. Ask only for what you cannot work without, such as its address or key. A key is a secret in `app.md`, never a value in the source or the chat.
- A database server on the user's Mac (Postgres) is only for a need the built-in one cannot meet, such as search by meaning or distances on a map. Give the reason in the design note.

## Say it in the design note

Every app's design note has a section **Where your data is kept**, in plain words, so that the user can object. Put it in the approval with the drawings.

- Database: "Your games are kept in a small database inside this project, on this Mac. If you would rather have a note for each game, say so."
- Notes: "Each entry is a note in `Journal/`, which you can read and change without the app."
- A service: "Your plants are kept in your Supabase project. The app needs its address and a key."
- An app for more than one person, kept in the database, adds: "Everyone uses it on this Mac. It can be put online to use from a phone." Build nothing extra for that: the same app works there unchanged. Pin a header with `position: sticky`, never `fixed`, so that it leaves room for the strip shown there without a connection.
- A Claude artifact: "What you enter in the artifact is kept in the artifact, at claude.ai. The copy in Helenite is for looking and for asking for changes; ask your agent to bring the latest data over."

## Build it

`create-helenite --template app-vite` starts with a database: `database: true`, `migrations/0001-start.sql`, `src/data/items.js` and a list you can add to. `--data notes` starts from notes instead. Use it when the table says notes, or a service: then replace the notes it reads with functions in `src/data/` that call the service through `api.net`, and drop `vault.read` from `app.md`.

- **All SQL is in `src/data/`**, one file for each kind of record. A file exports `sql` (every statement, as text) and typed functions that take `db` first. Screens call the functions and never hold SQL. The files import nothing from the screens, so a script can load them.
- **Screens read with `useData(list)`** from `src/helenite/db.jsx` (vanilla: `watchData(db, list, draw)` from `src/helenite/watch-data.js`). It gives `{ data, loading, error, refresh }` and reads again after every change. A read that depends on a value takes it as a dependency: `useData((db) => search(db, text), [text])`.
- **Tables** change only through a new numbered file in `migrations/`. The SQL to write, the errors and the limits are under "Database" in the [apps guide](https://github.com/0snug0/helenite-extras/blob/main/docs/dev/vault-apps.md#database).
- **`npm run check:db`** runs the migrations and every statement on SQLite and Postgres, so that the app can move to a host later. Run it after each change to `migrations/` or `src/data/`.

**An app with no build step** (`--template app`, `app-pages`): add `database: true` to `app.md`, write `migrations/0001-start.sql`, and keep the SQL in one `data/<records>.js` for each kind of record, with the same shape.
