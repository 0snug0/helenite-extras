// The Worker, and the page's side of it: who gets in, and what they may read and write.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { patternSource } from '../src/paths';
import { workerDb } from '../src/web/cloudflare-db';
import { forgetKeys } from '../src/web/cloudflare-jwt';
import { SCHEMA, SQL } from '../src/web/cloudflare-schema';
import worker, { type Env } from '../src/web/cloudflare-worker';
import { binding, openDb, rows, type Db } from './sqlite';

const HOST = 'https://chores.rivera.workers.dev';
const TEAM = 'https://rivera.cloudflareaccess.com';
const RSA = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
let ours: CryptoKeyPair;
let theirs: CryptoKeyPair;
let db: Db;
let env: Env;
let keys: any[];
let certs = 0;

beforeAll(async () => {
  [ours, theirs] = await Promise.all([1, 2].map(() => crypto.subtle.generateKey(RSA, true, ['sign', 'verify']) as Promise<CryptoKeyPair>)) as [CryptoKeyPair, CryptoKeyPair];
});

const b64 = (v: string | ArrayBuffer) => Buffer.from(v as any).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);
const good = () => ({ iss: TEAM, aud: ['this-app'], email: 'Ana@x.example', iat: now(), nbf: now() - 1, exp: now() + 600, type: 'app' });
async function token(claims: object = {}, o: { by?: CryptoKeyPair; header?: object } = {}): Promise<string> {
  const head = `${b64(JSON.stringify({ alg: 'RS256', kid: 'k1', typ: 'JWT', ...o.header }))}.${b64(JSON.stringify({ ...good(), ...claims }))}`;
  return `${head}.${b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', (o.by ?? ours).privateKey, new TextEncoder().encode(head)))}`;
}
const get = (path = '/', jwt?: string | null, init: RequestInit = {}) =>
  worker.fetch(new Request(`${HOST}${path}`, { ...init, headers: { ...(init.headers as object), ...(jwt ? { 'cf-access-jwt-assertion': jwt } : {}) } }), env);

beforeEach(async () => {
  forgetKeys();
  certs = 0;
  keys = [{ ...(await crypto.subtle.exportKey('jwk', ours.publicKey)), kid: 'k1' }];
  vi.stubGlobal('fetch', async (url: string) => {
    if (url !== `${TEAM}/cdn-cgi/access/certs`) throw new Error(`unexpected ${url}`);
    certs++;
    return Response.json({ keys });
  });
  db = openDb();
  db.exec(SCHEMA);
  const meta = (name: string, value: unknown) => rows(db, SQL.setMeta, [name, JSON.stringify(value)]);
  meta('people', ['sam@x.example', 'ana@x.example']);
  meta('app', { name: 'Chores', settings: { greeting: 'hi' }, read: patternSource(['Chores/**']), write: patternSource(['Chores/**', 'Inbox/*.md']) });
  rows(db, SQL.addNote, ['Chores/Dishes.md', 'SECRET', 1, 'sam@x.example', 5]);
  rows(db, SQL.addNote, ['Inbox/Hidden.md', 'HIDDEN', 0, 'sam@x.example', 5]);
  env = { DB: binding(db), ASSETS: { fetch: async () => new Response('PAGE') }, TEAM, AUD: 'this-app', CODE: '' };
});

describe('who gets in', () => {
  const refused = async (jwt: string | null, status = 403) => {
    for (const path of ['/', '/view.js', '/__deploy/app', '/__deploy/notes', '/nowhere']) {
      const res = await get(path, jwt);
      expect(res.status).toBe(status);
      expect(await res.text()).not.toMatch(/PAGE|SECRET|Chores/);
    }
  };

  it('a person on the list, with a token for this app', async () => {
    const res = await get('/', await token());
    expect(await res.text()).toBe('PAGE');
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(res.headers.get('cache-control')).toContain('private');
  });

  it('no one without the header, or with nonsense in it', async () => {
    await refused(null);
    for (const jwt of ['x', 'a.b.c', '..', `${await token()}.x`]) await refused(jwt);
  });

  it('no one with a forged token', async () => {
    await refused(await token({}, { by: theirs }));
    await refused(await token({}, { by: theirs, header: { jwk: await crypto.subtle.exportKey('jwk', theirs.publicKey) } }));
    const [h, , sig] = (await token()).split('.');
    await refused(`${h}.${b64(JSON.stringify({ ...good(), email: 'sam@x.example' }))}.${sig}`);
    await refused(`${b64(JSON.stringify({ alg: 'none', kid: 'k1' }))}.${b64(JSON.stringify(good()))}.`);
    await refused(await token({}, { header: { alg: 'none' } }));
    await refused(await token({}, { header: { alg: 'HS256' } }));
  });

  it('no one with a token for another app or team', async () => {
    await refused(await token({ aud: ['another-app'] }));
    await refused(await token({ aud: undefined }));
    await refused(await token({ iss: 'https://other.cloudflareaccess.com' }));
  });

  it('no one with an expired token, or one that does not count yet', async () => {
    await refused(await token({ exp: now() - 1 }));
    await refused(await token({ exp: undefined }));
    await refused(await token({ nbf: now() + 60 }));
  });

  it('no one who is not a person on the list', async () => {
    await refused(await token({ email: 'eve@x.example' }));
    await refused(await token({ email: undefined, common_name: 'service' }));
    rows(db, SQL.setMeta, ['people', '[]']);
    await refused(await token());
  });

  it('no one when the Worker does not know its own app', async () => {
    env.AUD = '';
    await refused(await token({ aud: [''] }));
  });

  it('no one while the keys cannot be read', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }));
    await refused(await token(), 503);
  });

  it('a person whose token has a new key, read once', async () => {
    await get('/', await token());
    await get('/', await token());
    expect(certs).toBe(1);
    const at = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(at + 61_000);
    keys = [{ ...(await crypto.subtle.exportKey('jwk', theirs.publicKey)), kid: 'k2' }];
    expect((await get('/', await token({}, { by: theirs, header: { kid: 'k2' } }))).status).toBe(200);
    for (let i = 0; i < 3; i++) await get('/', await token({}, { header: { kid: `made-up-${i}` } }));
    expect(certs).toBe(2);
    vi.restoreAllMocks();
  });
});

describe('what they may do', () => {
  /** The page's own code, speaking to the Worker as a browser does. */
  const page = async (email = 'ana@x.example') => {
    const jwt = await token({ email });
    const keysFetch = globalThis.fetch;
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => (url.startsWith('/') ? get(url, jwt, { ...init, headers: { ...(init?.headers as object), ...(init?.method !== 'GET' ? { origin: HOST } : {}) } }) : keysFetch(url)));
    return workerDb();
  };

  it('read and write the notes the app’s patterns allow', async () => {
    const d = await page();
    expect(await d.config()).toMatchObject({ name: 'Chores', email: 'ana@x.example' });
    expect(await d.notes()).toEqual([{ path: 'Chores/Dishes.md', text: 'SECRET', mtime: 5 }]);
    await d.change('Chores/Dishes.md', (text) => `${text}!`);
    await d.change('Chores/New.md', (text) => `${text}`);
    expect((await d.notes()).map((n) => n.text)).toEqual(['SECRET!', 'null']);
    expect(rows(db, "SELECT author FROM notes WHERE path = 'Chores/New.md'")).toEqual([{ author: 'ana@x.example' }]);
  });

  it('write but not read elsewhere, and nothing outside', async () => {
    const d = await page();
    await d.change('Inbox/Hidden.md', (text) => `was ${text}`);
    expect(rows(db, "SELECT text, readable FROM notes WHERE path = 'Inbox/Hidden.md'")).toEqual([{ text: 'was null', readable: 0 }]);
    const jwt = await token();
    expect((await get('/__deploy/note?path=Inbox/Hidden.md', jwt)).status).toBe(403);
    for (const path of ['Private/Diary.md', 'Chores/../Private/Diary.md', 'Chores/CLAUDE.md', 'Chores/.x.md', 'Chores/x.js', '.claude/x.md']) await expect(d.change(path, () => 'x')).rejects.toThrow('may write');
  });

  it('never write over a change that landed in between', async () => {
    const d = await page();
    let turns = 0;
    await d.change('Chores/Dishes.md', (text) => {
      if (!turns++) rows(db, "UPDATE notes SET text = 'theirs', version = 'n' WHERE path = ?1", ['Chores/Dishes.md']);
      return `${text} + mine`;
    });
    expect((await d.notes())[0]!.text).toBe('theirs + mine');
  });

  it('save data, and only from the app’s own page', async () => {
    const d = await page();
    await d.store('a', { n: 1 });
    await d.store('b', 2);
    await d.unstore('b');
    expect(await d.stored()).toEqual({ a: { n: 1 } });
    const jwt = await token();
    for (const origin of [{}, { origin: 'https://evil.example' }, { origin: 'null' }]) {
      expect((await get('/__deploy/store', jwt, { method: 'PUT', body: '{"key":"a","value":0}', headers: origin as any })).status).toBe(403);
    }
    await expect(d.store('big', 'x'.repeat(900_001))).rejects.toThrow('too large');
    expect((await get('/view.js', jwt, { method: 'POST' })).status).toBe(405);
  });
});
