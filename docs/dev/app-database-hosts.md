# An app's database at a host

An app calls `api.db` and never knows where its rows are ([Database](vault-apps.md#database)). This page is the contract between the three parts that let them be somewhere else: the **gateway** Deploy puts at the host, **Helenite**, which is the gateway's client, and **Deploy**, which moves the rows. The design is `docs/design/heleniteex-205.md`.

## The gateway

A Worker in front of a D1 database, or a Supabase Edge Function in front of a schema of its own in Postgres. Both answer the same calls. Its source is `catalog/plugins/deploy/src/web/db-*.ts`.

A call is `POST` to the gateway's address:

```http
content-type: application/json
x-helenite-key: <the key of this device>

{ "v": 1, "op": "batch", "args": { … } }
```

The answer is JSON: `{ "ok": true, "value": … }`, or `{ "ok": false, "error": { "code", "message" } }`. An answer that is no such JSON did not come from the gateway: the network, or the host itself. Supabase answers `540` for a paused project.

| `op` | Who | `args` | `value` |
|---|---|---|---|
| `state` | any key | `{ schema?: true }` | see below |
| `batch` | any key | `{ statements: [[sql, values], …], tables: [name, …] }` | `{ results: [rows or { changes }, …] }`. One transaction, at most 1,000 statements. `tables` are those the statements may change, a cascade's included; their change counts go up in the same transaction |
| `dump` | any key | `{ table, after: id or null }` | `{ rows, more }`: whole rows ordered by `id`, those after the id given |
| `migrate` | owner | `{ number, name, hash, statements: [sql, …] }` | `{ migration }`. One transaction. `number` must be above the last one |
| `phase` | owner | `{ to: "loading" }`, `{ to: "open" }`, `{ to: "closed" }` | the state. `loading` also deletes every row |
| `load` | owner | `{ table, rows }` | `{ rows: <count> }`. Only while `loading` |
| `hold` | owner | `{ id, seconds }`, at most 900 seconds; 0 lets go | the state. Refuses every write until then, and leaves reading alone. The same `id` extends it, another is refused |

`state` gives `{ v: 1, app, phase, migration, held, changes: { <table>: <count> }, you: { name, owner }, migrations: [{ number, name, hash }] }`, and with `schema` also `tables: [{ name, rows, columns: [{ name, type }], refs: [{ column, table }] }]`.

| `code` | Status | Means |
|---|---|---|
| `no-key` | 401 | No key, a wrong one, or one that was shut out. The answer is the same for all three |
| `browser` | 403 | The request has an `Origin` header. There are no CORS headers either |
| `not-owner` | 403 | Only the device that moved it may do this |
| `held` | 423 | It is being moved: reading works, a write does not |
| `loading` | 423 | The move into it is not finished |
| `moved` | 410 | It was moved away and is closed for good |
| `constraint`, `bad-request`, `not-portable`, `too-large`, `timeout`, `failed` | 4xx, 5xx | As in `api.db` |

**What it checks by itself.** One statement at a time, only `select`, `insert`, `update`, `delete` and `with`, only the functions of the portable set, no quoted names, and no name that starts with `_helenite`, `sqlite_`, `pragma_` or `pg_`. Helenite checks its full rules first. A write and the check that it is allowed are one transaction, so `hold` and `closed` leave no gap.

**Keys.** 32 random bytes, as base64url. The gateway's secret `KEYS` is `[{ "name", "sha256", "owner" }]`, at most 30. A key is never in the database, in a file of the project, in a log or in an error.

## What is in the project

`.helenite/apps/<id>/db.json` says that the database is not on this Mac. Without it, it is. No secret is in it:

```json
{ "version": 1, "host": "cloudflare", "address": "https://helenite-reading-list.example.workers.dev", "name": "helenite-reading-list" }
```

`host` is `cloudflare` or `supabase`. It is written to a temporary file and renamed, and that is the switch.

## The code someone is given

`helenite-db:` and the base64url of the JSON `{ "a": app id, "u": address, "h": host, "n": name, "k": key }`. A key is kept bound to its address: with another address in `db.json`, Helenite asks for a code and sends nothing.

## What Helenite offers Deploy

`window.helenite.apps.database(appId)` gives `call(op, arg)`, as App info uses it. For Deploy:

| `op` | `arg` | Gives |
|---|---|---|
| `where` | | `{ at: "here" }` or `{ at: "hosted", host, address, name, state, owner, copied }`; both with `backup: { name, size, at } or null`. `state` is `ready`, `offline`, `paused`, `needs-code` or `moved`; `copied` is when the copy to read was last refreshed |
| `info` | | As before, also for a hosted database |
| `hold` | `{ id, seconds }` | Refuses changes from the app, jobs, services and agents with `busy`, "it is being moved". In memory only, so a stopped Helenite lets go. For a hosted database it also holds the gateway. `seconds: 0` lets go |
| `exportTo` | `{ path }` | `{ rows }`. The export file, with no dialog. From a hosted database it is made with `dump`, and fails when a count changed meanwhile |
| `stage` | `{ from }` | `{ rows }`. Makes a local database beside the live one from an export, and changes nothing else |
| `stagedExport` | `{ path }` | `{ rows }`. An export of the staged one, to compare |
| `switch` | `{ hold, to: { at: "here" } }` or `{ hold, to: { at: "hosted", host, address, name, key, owner: true } }` | `{ closed }`. The one step that changes where `api.db` points. `here` puts the staged database in place. Refused when the hold is not this one or has lapsed. The database it leaves is kept: a local file is renamed to `db.nosync/moved-<date>.db`, and a hosted one is told `closed`, again later when that fails |
| `unstage` | | Deletes the staged database |
| `join` | `{ code }` | `{ name }`. Points the app at a shared database, after trying the key |
| `dropBackup` | | Deletes the kept local file |
| `gateway` | `{ op, args }` | A call to the current host with the key Helenite keeps |

An agent's `app_db_move` opens Deploy at the filled-in form: the view `deploy` with the state `{ screen: "move", move: { app: <id>, to: "cloudflare" | "supabase" | "here" } }`.
