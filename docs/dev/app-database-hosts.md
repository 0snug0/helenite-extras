# An app's database at a host

An app calls `api.db` and never knows where its rows are ([Database](vault-apps.md#database)). This page is the contract between the three parts that let them be somewhere else: the **gateway** at the host, **Helenite**, which is the gateway's client, and **Deploy**, which puts a gateway in the user's own account and moves the rows. The design is `docs/design/heleniteex-205.md`.

There are three hosts: `cloudflare` and `supabase`, in the user's own account, and `helenite`, [the relay behind helenite.app](#a-database-at-helenite).

## The gateway

A Worker in front of a D1 database, a Supabase Edge Function in front of a schema of its own in Postgres, or Helenite's relay in front of a Durable Object with its own SQLite. All answer the same calls.

Who gets in, which SQL is let through and the calls are the package `@helenite/db-gateway` (`packages/db-gateway`). It uses Web APIs only, so it runs in a Worker, Node and Deno, and it knows no host. A host brings a `Store`, the database itself. For SQLite that is the package's `d1Store`, which D1 and the relay share; for Postgres it is Deploy's `catalog/plugins/deploy/src/web/db-pg-store.ts`. A new `Store` runs the package's tests, `testing/suite.ts`.

There are three ways in:

| Way | Function | May ask |
|---|---|---|
| A key, from a device | `serve(request, { app, store, keys })` | Any `op`; those marked owner only with an owner's key |
| A caller the host already knows | `serveCaller(request, { app, store }, { you, ops })` | The `op`s in `ops` |
| [A pass](#a-pass-for-a-page-at-helenite), from one web page | `serve(request, { …, pass: { gateway, origin, keys } })` | `state` and `batch` |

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
| `browser` | 403 | The request has an `Origin` header, and not the one origin of `pass`. There are no CORS headers either |
| `no-pass` | 401 | From the page of `pass`: no pass, or one that is refused, whatever the reason. Ask Helenite for a new one |
| `not-allowed` | 403 | This `op` is not among those the caller may ask |
| `not-owner` | 403 | Only the device that moved it may do this |
| `held` | 423 | It is being moved: reading works, a write does not |
| `loading` | 423 | The move into it is not finished |
| `moved` | 410 | It was moved away and is closed for good |
| `over-limit` | 413 | Only at Helenite: the plan is full. Nothing can be added; reading, deleting and `dump` go on. The message is a sentence for the screen |
| `busy` | 409, 429 | Only at Helenite: it is being put back to an earlier day, or a page asks too much at once. Nothing was done; try again |
| `constraint`, `bad-request`, `not-portable`, `too-large`, `timeout`, `failed` | 4xx, 5xx | As in `api.db` |

**What it checks by itself.** One statement at a time, only `select`, `insert`, `update`, `delete` and `with`, only the functions of the portable set, no quoted names, and no name that starts with `_helenite`, `sqlite_`, `pragma_` or `pg_`. Helenite checks its full rules first. A write and the check that it is allowed are one transaction, so `hold` and `closed` leave no gap.

**Keys.** 32 random bytes, as base64url. The gateway's secret `KEYS` is `[{ "name", "sha256", "owner" }]`, at most 30. A key is never in the database, in a file of the project, in a log or in an error.

## A caller the host already knows

A host that has its own way to tell who asks, such as Helenite's relay with a visitor's session, uses `serveCaller`. It hands over `you` (`{ name, owner }`, the name being the email) and `ops`, the list of calls allowed. For a visitor that is `VISITOR_OPS`: `state` and `batch`. Being the owner adds nothing to the list, and an `op` on the list that is for owners still needs `owner: true`.

`serveCaller` looks at no key, no pass and no `Origin`. The host checks the session and the `Origin` before it calls. Anyone who may not `load` gets `loading` until the database is filled, the owner too.

## A database at Helenite

The relay keeps a database for each app that asks for one, whether or not its pages are online. The calls are the ones above. What differs is who gets in, and that a plan has limits.

**A computer** has a key, as at the other hosts, and may ask everything. The address is on the relay's own origin, `https://helenite.app/_relay/db/<username>/<id>`, never on the account's own address, where apps are shown. The computer makes its key and sends the relay only the hash, with the account's token: `DATABASE_PATHS` in `packages/relay-protocol` of the Helenite repo, which also has listing, removing and going back to an earlier day. A key goes when its computer is signed out of the account.

**A visitor** of the app has a session, and no key. An app at Helenite runs in a frame without an origin, so it cannot reach the database by itself. It asks the page around it, with the messages of the frame (`{helenite: 1, type: "call", id, method, args: […]}`, answered by `result`):

| `method` | `args` | Answers |
|---|---|---|
| `db.state` | `[{ schema?: true }]` or none | `state`, as above |
| `db.batch` | `[{ statements, tables }]` | `batch`, as above |
| `visitor` | | `{ email, owner }`. `email` is null for someone who came by an invite link. The whole answer is null when nobody is signed in. In an app with roles also `role` |
| `request` | `[{ id, kind, ticket, data }]` | `{ id }`. Only in an app with roles, below |

The app's side is the web shim, which makes `api.db` and `api.visitor()` of these: `packages/create-helenite/web-shim/db.js`. What an app sees of it is in [Database, Online](vault-apps.md#online).

**An app with roles** is one whose people may not all do the same. So far that is the Work queue alone, which Helenite puts online itself. Its people can only read the database: any other statement from them is `not-allowed` (403). What they want done they ask for with `request` (`api.db.request` in the shim), which the page posts to `<app>/_relay/request`. The relay checks that their role allows that `kind`, and writes the row in the app's `requests` table itself, with their address and role. The owner's computer does it or refuses it, in the same row.

The page posts the call to `<app>/_relay/db`, with the visitor's session. The relay checks on every call that `Origin` is the address itself, that the session stands, and that the app still lets this person in. `you.name` in `state` is the email, or empty. These answers come only here:

| `code` | Status | Means, and what the page of the app can do |
|---|---|---|
| `no-session` | 401 | Signed out, or the session ended. Reload the page to sign in |
| `not-invited` | 403 | This person is not on the app's list any more |
| `no-database` | 404 | The app has no database at Helenite, or was taken offline |
| `browser` | 403 | The call came from another origin than the app's address |
| `not-allowed` | 403 | Any `op` but `state` and `batch` |
| `offline` | | From the page: there is no connection, and nothing was sent |
| `lost` | | From the page: no answer came. A change may have been saved or not: look before trying again |
| `unavailable` | | From the page: it does not know this method |

**What the app is told.** The shim gives every refusal one of the codes of `api.db`:

| From the page or the relay | `err.code` | Also |
|---|---|---|
| `offline`, `lost`, `no-session`, `not-invited`, `moved` | `unavailable` | The strip above the app. After `lost` it asks for `state` once: when that is answered, a read is `timeout` and a change "may have been saved or not", with no strip |
| `no-database`, `unavailable` | `unavailable` | |
| `held`, `loading`, `busy` | `busy` | |
| `constraint`, `bad-request`, `not-portable`, `too-large`, `over-limit`, `timeout` | the same | |
| anything else | `failed` | |

**Limits** are the account's, over all its databases: the space, and the rows changed in a month. A changed row counts once more for each index it is in. Changing a row is still possible when only the space is full, as long as the database does not grow. Nothing is deleted at a limit, also not when a plan ends.

**An app with a database can never be open to anyone.** The relay refuses it, and refuses a database for an app that is.

**An earlier day.** The relay can put a database back to any moment of the last 30 days, and undo that. Every change count then goes up, so a computer or a page that compares them reads the rows again.

## A pass, for a page at Helenite

An app's pages can be at Helenite while its database is in the user's own account. The page then calls the user's gateway from the browser, with a pass: Helenite signs who the visitor is, and the gateway checks it. Helenite never has the gateway's key, and the gateway has only Helenite's public keys. Deploy does not switch this on yet: without `pass`, a gateway refuses every web page as before.

A pass is a compact JWS (RFC 7515), signed with ECDSA on P-256 and SHA-256 (`ES256`):

```json
{ "alg": "ES256", "typ": "helenite-pass+jwt", "kid": "2026-12" }
{ "aud": "https://helenite-reading-list.example.workers.dev", "app": "reading-list", "email": "ana@example.com", "owner": false, "iat": 1798621200, "exp": 1798621500 }
```

`aud` is the gateway's address, exactly as in `db.json`. The email is in lower case. A pass ends 5 minutes after it is signed.

- **`newPassKey(kid)`** makes a pair: `signer`, which stays at Helenite, and `key`, the public JWK with its `kid`, which gateways get.
- **`signPass({ app, email, owner, gateway }, signer)`** gives the text.
- **`checkPass(text, { app, gateway, keys })`** gives `{ app, email, owner, gateway }`, or `null`.

**What `checkPass` checks.** The algorithm is fixed: a header with another `alg`, `none` included, another `typ` or a `crit` is refused. The `kid` must be of a key on the list, and the signature that key's. Then `aud` and `app` must be this gateway and this app, and `exp` in the future, but at most 6 minutes ahead (the clocks may differ by one). Each part has one spelling only, so a pass with any character changed is refused.

**To change keys**, add the new public key to every gateway's list, sign with the new one, and take the old key off the list 5 minutes later or more.

The page sends the pass in the header `x-helenite-pass`, with the body of any other call:

```http
origin: https://ana.helenite.app
content-type: application/json
x-helenite-pass: <the pass>
```

The gateway answers only the origin it was given, compared as a whole; `null` is never one. It answers the browser's `OPTIONS` request with 204, and puts `access-control-allow-origin` on every answer to that page, so the page can read `no-pass` and ask for a new pass. From that page a key is not looked at, and without an `Origin` a pass is not. A pass can be used again until it ends: it is no one-time code.

## What is in the project

`.helenite/apps/<id>/db.json` says that the database is not on this Mac. Without it, it is. No secret is in it:

```json
{ "version": 1, "host": "cloudflare", "address": "https://helenite-reading-list.example.workers.dev", "name": "helenite-reading-list" }
```

`host` is `cloudflare`, `supabase` or `helenite`. It is written to a temporary file and renamed, and that is the switch.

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

An agent's `app_db_move` opens Deploy at the filled-in form: the view `deploy` with the state `{ screen: "move", move: { app: <id>, to: "cloudflare" | "supabase" | "here" } }`. Deploy does not move to or from `helenite`: Helenite does that itself.
