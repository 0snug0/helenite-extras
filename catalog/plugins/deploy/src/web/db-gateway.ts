// The gateway in front of an app's database at a host: who asks, and which call. The same for every host; what differs is
// the `Store`. The calls and their answers are in docs/dev/app-database-hosts.md.
import { check, GatewayError, isName, values, type Checked, type DbRow, type DbValue } from './db-rules';

export type Phase = 'loading' | 'open' | 'closed';
export interface Meta {
  phase: Phase;
  hold: { id: string; until: number } | null;
  changes: Record<string, number>;
  migrations: { number: number; name: string; hash: string }[];
}
export interface TableInfo {
  name: string;
  rows: number;
  columns: { name: string; type: string }[];
  refs: { column: string; table: string }[];
}
export interface Statement extends Checked {
  values: DbValue[];
}
export type Result = DbRow[] | { changes: number };

/** One database. Every method is one transaction. */
export interface Store {
  meta(): Promise<Meta>;
  tables(): Promise<TableInfo[]>;
  /** With tables to change it is refused (`Shut`) unless the database is open and not held. */
  batch(statements: Statement[], tables: string[], now: number): Promise<Result[]>;
  dump(table: string, after: string | null): Promise<{ rows: DbRow[]; more: boolean }>;
  migrate(m: { number: number; name: string; hash: string }, statements: Checked[]): Promise<void>;
  /** Drops the app's tables, and starts over. */
  clear(): Promise<void>;
  setPhase(phase: Phase): Promise<void>;
  /** False when another hold still counts. */
  hold(id: string, until: number, now: number): Promise<boolean>;
  load(table: string, rows: DbRow[]): Promise<void>;
}
/** The store refused a write because of the phase or a hold. */
export class Shut extends Error {}

export interface GatewayEnv {
  app: string;
  /** The secret: a list of { name, sha256, owner }. */
  keys: string | undefined;
  store: Store;
  now?: () => number;
}
export interface You { name: string; owner: boolean }

export const LIMIT = { rows: 10_000, bytes: 10 * 1024 * 1024, statements: 1_000, body: 24 * 1024 * 1024 };
const HOLD_MS = 900_000;

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, '0')).join('');
export const fingerprint = async (key: string): Promise<string> => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)));

/** Looks at every key on the list, and at every character of each, so that the time it takes says nothing. */
export async function who(key: string | null, list: string | undefined): Promise<You | null> {
  const mine = await fingerprint(key ?? '');
  let all: { name?: unknown; sha256?: unknown; owner?: unknown }[] = [];
  try {
    const read = JSON.parse(list ?? '[]');
    if (Array.isArray(read)) all = read;
  } catch {
    // No list anyone is on.
  }
  let you: You | null = null;
  for (const k of all) {
    const theirs = typeof k?.sha256 === 'string' && k.sha256.length === mine.length ? k.sha256 : 'x'.repeat(mine.length);
    let differs = 0;
    for (let i = 0; i < mine.length; i++) differs |= mine.charCodeAt(i) ^ theirs.charCodeAt(i);
    if (!differs) you = { name: String(k.name ?? ''), owner: k.owner === true };
  }
  return key ? you : null;
}

const wrong = (message: string): never => {
  throw new GatewayError('bad-request', message);
};
const shut = (m: Meta, now: number): GatewayError => {
  if (m.phase === 'closed') return new GatewayError('moved', 'This database was moved to another place.', 410);
  if (m.phase === 'loading') return new GatewayError('loading', 'This database is still being filled.', 423);
  if (m.hold && m.hold.until > now) return new GatewayError('held', 'This database is being moved. Reading works, changing does not.', 423);
  return new GatewayError('busy', 'The database was busy. Try again.', 409);
};

async function run(env: GatewayEnv, you: You, op: unknown, args: Record<string, unknown>): Promise<unknown> {
  const { store } = env;
  const now = (env.now ?? Date.now)();
  const owner = () => {
    if (!you.owner) throw new GatewayError('not-owner', 'Only the one who moved this database can do that.', 403);
  };
  const state = async (schema = false) => {
    const m = await store.meta();
    return {
      v: 1, app: env.app, phase: m.phase, migration: m.migrations.at(-1)?.number ?? 0, held: !!m.hold && m.hold.until > now,
      changes: m.changes, you, migrations: m.migrations, ...(schema ? { tables: await store.tables() } : {}),
    };
  };
  const open = async () => {
    const m = await store.meta();
    // While it is filled, only the one who fills it looks.
    if (m.phase !== 'open' && !(m.phase === 'loading' && you.owner)) throw shut(m, now);
  };

  if (op === 'state') return state(args.schema === true);
  if (op === 'batch') {
    const { statements } = args;
    if (!Array.isArray(statements) || !statements.length) return wrong('Give a list of [sql, values].');
    if (statements.length > LIMIT.statements) throw new GatewayError('too-large', `At most ${LIMIT.statements} statements at once.`, 413);
    const list = statements.map((s): Statement => {
      if (!Array.isArray(s)) return wrong('Give each statement as [sql, values].');
      const c = check(s[0]);
      return { ...c, values: values(s[1], c.params) };
    });
    const named = args.tables ?? [];
    if (!Array.isArray(named) || named.length > 200 || !named.every(isName)) return wrong('The tables must be a list of names.');
    const writes = list.some((s) => s.verb !== 'select');
    const tables = writes ? [...new Set([...named, ...list.flatMap((s) => s.changes ?? [])])].filter(isName).sort() : [];
    if (!writes) await open();
    let results: Result[];
    try {
      results = await store.batch(list, tables, now);
    } catch (e) {
      throw e instanceof Shut ? shut(await store.meta(), now) : e;
    }
    let rows = 0;
    let bytes = 0;
    for (const r of results) if (Array.isArray(r)) for (const row of ((rows += r.length), r)) for (const v of Object.values(row)) bytes += typeof v === 'string' ? v.length : 8;
    if (rows > LIMIT.rows || bytes > LIMIT.bytes) throw new GatewayError('too-large', `The answer is over ${LIMIT.rows.toLocaleString('en')} rows or ${LIMIT.bytes / 1024 / 1024} MB: ask for less with where or limit.`, 413);
    return { results };
  }
  if (op === 'dump') {
    if (!isName(args.table) || !(args.after === null || args.after === undefined || typeof args.after === 'string')) return wrong('Name a table, and the last id.');
    await open();
    return store.dump(args.table, args.after ?? null);
  }
  owner();
  if (op === 'migrate') {
    const { number, name, hash, statements } = args;
    if (!Number.isInteger(number) || typeof name !== 'string' || typeof hash !== 'string' || !Array.isArray(statements)) return wrong('A migration has a number, a name, a hash and statements.');
    const m = await store.meta();
    if (m.phase === 'closed' || (m.hold && m.hold.until > now)) throw shut(m, now);
    const last = m.migrations.at(-1)?.number ?? 0;
    if ((number as number) <= last) return wrong(`Migration ${last} already ran here.`);
    await store.migrate({ number: number as number, name, hash }, statements.map((s) => {
      const c = check(s, { migration: true });
      if (c.params) wrong('A migration has no values to put in place of ?.');
      return c;
    }));
    return { migration: number };
  }
  if (op === 'phase') {
    const { to } = args;
    const m = await store.meta();
    if (to === 'loading') {
      // What someone may have written is never thrown away here: only what is not open, or was never changed since.
      if (m.phase === 'open' && Object.values(m.changes).some((n) => n > 0)) throw new GatewayError('constraint', 'This database is in use, so it is not filled again.', 409);
      await store.clear();
    } else if (to === 'open' || to === 'closed') await store.setPhase(to);
    else return wrong('The phase is loading, open or closed.');
    return state();
  }
  if (op === 'hold') {
    const { id, seconds } = args;
    if (typeof id !== 'string' || !id || id.length > 64 || typeof seconds !== 'number' || !(seconds >= 0)) return wrong('A hold has an id and seconds.');
    if (!(await store.hold(id, seconds ? now + Math.min(seconds * 1000, HOLD_MS) : 0, now))) throw new GatewayError('held', 'This database is being moved from somewhere else.', 423);
    return state();
  }
  if (op === 'load') {
    const { table, rows } = args;
    if (!isName(table) || !Array.isArray(rows) || !rows.every((r) => r && typeof r === 'object' && !Array.isArray(r))) return wrong('Name a table, and give its rows.');
    const m = await store.meta();
    if (m.phase !== 'loading') throw new GatewayError('constraint', 'Rows are loaded only before the database opens.', 409);
    if (rows.length) await store.load(table, rows as DbRow[]);
    return { rows: rows.length };
  }
  return wrong(`No call ${String(op).slice(0, 40)}.`);
}

const answer = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

export async function serve(req: Request, env: GatewayEnv): Promise<Response> {
  try {
    if (req.headers.has('origin')) throw new GatewayError('browser', 'A web page cannot use this database.', 403);
    const you = await who(req.headers.get('x-helenite-key'), env.keys);
    if (!you) throw new GatewayError('no-key', 'This key does not open the database.', 401);
    if (req.method !== 'POST') throw new GatewayError('bad-request', 'Send a POST.', 405);
    if (Number(req.headers.get('content-length') ?? 0) > LIMIT.body) throw new GatewayError('too-large', 'That is too much at once.', 413);
    let body: { v?: unknown; op?: unknown; args?: unknown };
    try {
      body = await req.json();
    } catch {
      return answer(400, { ok: false, error: { code: 'bad-request', message: 'The body is not JSON.' } });
    }
    if (body?.v !== 1) throw new GatewayError('bad-request', 'This gateway speaks version 1. Update Deploy, or Helenite.');
    const args = body.args && typeof body.args === 'object' ? (body.args as Record<string, unknown>) : {};
    return answer(200, { ok: true, value: await run(env, you, body.op, args) });
  } catch (e) {
    if (e instanceof GatewayError) return answer(e.status, { ok: false, error: { code: e.code, message: e.message } });
    return answer(500, { ok: false, error: { code: 'failed', message: (e as Error)?.message ?? 'The database failed.' } });
  }
}
