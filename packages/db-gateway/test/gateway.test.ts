// The ways in: a key, a caller the host knows, and a pass from one web page. What the calls do on a real database is
// tested where the databases are (catalog/plugins/deploy/test/db-gateway.test.ts).
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { fingerprint, newPassKey, serve, serveCaller, signPass, VISITOR_OPS, type GatewayEnv, type Meta, type PassKey, type PassSigner, type Store } from '../src';

const GATEWAY = 'https://db.example.workers.dev';
const PAGE = 'https://ana.helenite.app';
const NOW = Date.UTC(2026, 11, 30, 9);
const OPS = ['state', 'batch', 'dump', 'migrate', 'phase', 'load', 'hold', 'nonsense'];
const READ = { statements: [['select 1 as one']] };

let asked: string[];
let meta: Meta;
let signer: PassSigner;
let key: PassKey;
let env: GatewayEnv;
const store = new Proxy({} as Store, {
  get: (_, name: string) => async () => {
    if (name === 'meta') return meta;
    asked.push(name);
    return name === 'batch' ? [[{ one: 1 }]] : name === 'dump' ? { rows: [], more: false } : name === 'hold' ? true : undefined;
  },
});
const request = (op: string, args: unknown = {}, headers: Record<string, string> = {}) => new Request(GATEWAY, { method: 'POST', headers, body: JSON.stringify({ v: 1, op, args }) });
const cors = (r: Response) => [...r.headers.keys()].filter((h) => h.startsWith('access-control'));
const code = async (r: Response) => ((await r.json()) as any).error?.code;
const pass = (o = {}) => signPass({ app: 'reading-list', email: 'ana@example.com', owner: false, gateway: GATEWAY, ...o }, signer, NOW);

beforeAll(async () => {
  ({ signer, key } = await newPassKey('one'));
});
beforeEach(async () => {
  asked = [];
  meta = { phase: 'open', hold: null, changes: {}, migrations: [] };
  env = { app: 'reading-list', store, now: () => NOW, keys: JSON.stringify([{ name: 'This Mac', sha256: await fingerprint('k'), owner: true }]), pass: { gateway: GATEWAY, origin: PAGE, keys: [key] } };
});

describe('a caller the host already knows', () => {
  const visitor = { you: { name: 'ana@example.com', owner: true }, ops: VISITOR_OPS };
  it('gets the calls on the list, and no other, an owner too', async () => {
    const res = await serveCaller(request('state'), env, visitor);
    expect(((await res.json()) as any).value).toMatchObject({ app: 'reading-list', you: { name: 'ana@example.com', owner: true } });
    expect((await serveCaller(request('batch', READ), env, visitor)).status).toBe(200);
    asked = [];
    for (const op of OPS.slice(2)) {
      const r = await serveCaller(request(op, { to: 'closed', id: 'x', seconds: 1, table: 'books', rows: [] }), env, visitor);
      expect([r.status, await code(r)], op).toEqual([403, 'not-allowed']);
    }
    expect((await serveCaller(request('state'), env, { ...visitor, ops: [] })).status).toBe(403);
    expect(asked).toEqual([]);
  });
  it('needs no key, and is not the owner because a list allows an owner’s call', async () => {
    expect((await serveCaller(request('hold', { id: 'x', seconds: 1 }), env, { you: { name: 'Mac', owner: true }, ops: ['hold'] })).status).toBe(200);
    expect(await code(await serveCaller(request('hold', { id: 'x', seconds: 1 }), env, { you: { name: 'Ana', owner: false }, ops: ['hold'] }))).toBe('not-owner');
  });
  it('is told nothing the host put beside the name, and sees no half-filled database', async () => {
    const res = await serveCaller(request('state'), env, { ...visitor, you: { ...visitor.you, session: 'secret' } as any });
    expect(((await res.json()) as any).value.you).toEqual(visitor.you);
    meta.phase = 'loading';
    expect(await code(await serveCaller(request('batch', READ), env, visitor))).toBe('loading');
    expect((await serve(request('batch', READ, { 'x-helenite-key': 'k' }), env)).status).toBe(200);
  });
});

describe('a pass from the one web page', () => {
  it('opens state and batch, with CORS headers for that page', async () => {
    const headers = { origin: PAGE, 'x-helenite-pass': await pass() };
    const res = await serve(request('state', {}, headers), env);
    expect([res.status, res.headers.get('access-control-allow-origin'), res.headers.get('vary'), res.headers.get('access-control-allow-credentials')]).toEqual([200, PAGE, 'Origin', null]);
    expect(((await res.json()) as any).value.you).toEqual({ name: 'ana@example.com', owner: false });
    expect((await serve(request('batch', READ, headers), env)).status).toBe(200);
    const owner = { ...headers, 'x-helenite-pass': await pass({ owner: true }), 'x-helenite-key': 'k' };
    for (const op of OPS.slice(2)) expect(await code(await serve(request(op, {}, owner), env)), op).toBe('not-allowed');
  });
  it('lets the browser ask first', async () => {
    const res = await serve(new Request(GATEWAY, { method: 'OPTIONS', headers: { origin: PAGE, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type, x-helenite-pass' } }), env);
    expect([res.status, res.headers.get('access-control-allow-origin'), res.headers.get('access-control-allow-methods'), res.headers.get('access-control-allow-headers')]).toEqual([204, PAGE, 'POST', 'content-type, x-helenite-pass']);
  });
  it('is refused in a way the page can read, so that it asks for a new one', async () => {
    const late = { ...env, now: () => NOW + 300_000 };
    for (const [t, e] of [[await pass(), late], [await pass({ app: 'other' }), env], [await pass({ gateway: 'https://x.example' }), env], ['', env]] as const) {
      const res = await serve(request('state', {}, { origin: PAGE, 'x-helenite-pass': t }), e);
      expect([res.status, res.headers.get('access-control-allow-origin'), await code(res)]).toEqual([401, PAGE, 'no-pass']);
    }
    // A key is for a device, and never for a page.
    expect(await code(await serve(request('state', {}, { origin: PAGE, 'x-helenite-key': 'k' }), env))).toBe('no-pass');
  });
  it('is no use from another page, or from no page', async () => {
    const t = await pass();
    for (const origin of ['https://evil.example', 'null', `${PAGE}.evil.example`, 'http://ana.helenite.app']) {
      for (const method of ['POST', 'OPTIONS']) {
        const res = await serve(new Request(GATEWAY, { method, headers: { origin, 'x-helenite-pass': t }, ...(method === 'POST' ? { body: '{}' } : {}) }), env);
        expect([res.status, cors(res), await code(res)], `${method} ${origin}`).toEqual([403, [], 'browser']);
      }
    }
    expect(await code(await serve(request('state', {}, { 'x-helenite-pass': t }), env))).toBe('no-key');
    env.pass!.origin = 'null';
    expect(await code(await serve(request('state', {}, { origin: 'null', 'x-helenite-pass': t }), env))).toBe('browser');
  });
  it('changes nothing for a gateway that was not told of passes', async () => {
    delete env.pass;
    const res = await serve(request('state', {}, { origin: PAGE, 'x-helenite-pass': await pass() }), env);
    expect([res.status, cors(res), await code(res)]).toEqual([403, [], 'browser']);
    expect((await serve(request('state', {}, { 'x-helenite-key': 'k' }), env)).status).toBe(200);
  });
});
