# @helenite/db-gateway

The gateway in front of an app's database, at any host: who may ask, which SQL is let through, and the calls. It uses Web APIs only, so it runs in a Cloudflare Worker, Node and Deno, and it depends on nothing.

The host brings the database, as a `Store`. For SQLite there is `d1Store`: over D1, and over anything that runs a list of statements in one transaction as D1's `batch` does, such as a Durable Object's storage. Deploy has one for Postgres (`catalog/plugins/deploy/src/web/db-pg-store.ts`).

`testing/suite.ts` has the tests of a `Store`: `storeSuite(name, make)`, in a Vitest file of yours. Deploy runs them on SQLite and Postgres, Helenite's relay on its own.

| Export | For |
|---|---|
| `serve(request, env)` | A request from the network, let in by its key or, from one web page, by a pass |
| `serveCaller(request, env, { you, ops })` | A caller the host already knows. A visitor gets `VISITOR_OPS` |
| `d1Store(db)` | The `Store` for SQLite |
| `signPass`, `checkPass`, `newPassKey` | The signed pass, for a page at Helenite and a database in the user's own account |
| `check`, `values`, `tokenize`, `GatewayError`, `Shut`, `who`, `LIMIT` | The parts, for a `Store` |

The calls, the codes and the pass are described in [`docs/dev/app-database-hosts.md`](../../docs/dev/app-database-hosts.md).
