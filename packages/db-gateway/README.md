# @helenite/db-gateway

The gateway in front of an app's database, at any host: who may ask, which SQL is let through, and the calls. It uses Web APIs only, so it runs in a Cloudflare Worker, Node and Deno, and it depends on nothing.

The host brings the database, as a `Store`. Deploy has one for D1 and one for Postgres (`catalog/plugins/deploy/src/web`).

| Export | For |
|---|---|
| `serve(request, env)` | A request from the network, let in by its key or, from one web page, by a pass |
| `serveCaller(request, env, { you, ops })` | A caller the host already knows. A visitor gets `VISITOR_OPS` |
| `signPass`, `checkPass`, `newPassKey` | The signed pass, for a page at Helenite and a database in the user's own account |
| `check`, `values`, `tokenize`, `GatewayError`, `Shut`, `who`, `LIMIT` | The parts, for a `Store` |

The calls, the codes and the pass are described in [`docs/dev/app-database-hosts.md`](../../docs/dev/app-database-hosts.md).
