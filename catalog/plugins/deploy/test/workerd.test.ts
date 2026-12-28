// The Worker in Cloudflare's own runtime, with the settings it goes online with: static files behind it, a D1 database and
// the sign-in check. Only with scripts/wrangler-dev.mjs, which names the tool; no account is used.
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { patternSource } from '../src/paths';
import { writeWorker } from '../src/providers/cloudflare-tool';
import { SCHEMA } from '../src/web/cloudflare-schema';

const wrangler = process.env.WRANGLER;
let dir: string;
let dev: ChildProcess | undefined;
let certs: http.Server;
let at: string;
let team: string;
let key: CryptoKeyPair;

const freePort = () => new Promise<number>((resolve) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address() as net.AddressInfo; s.close(() => resolve(port)); }); });
const b64 = (v: string | ArrayBuffer) => Buffer.from(v as any).toString('base64url');
async function token(claims: object = {}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const head = `${b64(JSON.stringify({ alg: 'RS256', kid: 'k1' }))}.${b64(JSON.stringify({ iss: team, aud: ['this-app'], email: 'ana@x.example', nbf: now - 1, exp: now + 600, ...claims }))}`;
  return `${head}.${b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key.privateKey, new TextEncoder().encode(head)))}`;
}
const ask = (p: string, jwt?: string, init: RequestInit = {}) => fetch(`${at}${p}`, { redirect: 'manual', ...init, headers: { ...(jwt ? { 'cf-access-jwt-assertion': jwt } : {}), ...(init.headers as object) } });

describe.skipIf(!wrangler)('the Worker in Cloudflare’s runtime', () => {
  beforeAll(async () => {
    key = (await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const jwk = { ...(await crypto.subtle.exportKey('jwk', key.publicKey)), kid: 'k1' };
    const certsPort = await freePort();
    certs = http.createServer((_, res) => res.end(JSON.stringify({ keys: [jwk] }))).listen(certsPort, '127.0.0.1');
    team = `http://127.0.0.1:${certsPort}`;
    dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-')));
    const { pageScript } = await import('../build.config.mjs' as string);
    const files = new Map([['index.html', Buffer.from('<p>PAGE')], ['view.js', Buffer.from('CODE')]]);
    writeWorker(dir, { account: 'a'.repeat(32), name: 'chores-1', domain: null, files, spa: true, app: { script: await pageScript('cloudflare-worker'), database: '11111111-1111-4111-8111-111111111111', team, aud: 'this-app', code: false } });
    const q = (v: unknown) => `'${JSON.stringify(v).replace(/'/g, "''")}'`;
    const app = { name: 'Chores', settings: {}, read: patternSource(['Chores/**']), write: patternSource(['Chores/**']) };
    fs.writeFileSync(path.join(dir, 'seed.sql'), `${SCHEMA};\nINSERT INTO meta VALUES ('people', ${q(['ana@x.example'])}), ('app', ${q(app)});\nINSERT INTO notes VALUES ('Chores/A.md', 'SECRET', 1, 'v1', 'sam', 5);\n`);
    const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1', HOME: dir, XDG_CONFIG_HOME: dir };
    const seeded = spawnSync(wrangler!, ['d1', 'execute', 'chores-1', '--local', '--file', 'seed.sql', '--config', 'wrangler.json'], { cwd: dir, env, encoding: 'utf8' });
    if (seeded.status) throw new Error(`${seeded.stdout}\n${seeded.stderr}`);
    const port = await freePort();
    at = `http://127.0.0.1:${port}`;
    let said = '';
    dev = spawn(wrangler!, ['dev', '--local', '--config', 'wrangler.json', '--ip', '127.0.0.1', '--port', String(port)], { cwd: dir, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    for (const s of [dev.stdout!, dev.stderr!]) s.on('data', (d) => (said += d));
    for (let i = 0; !(await fetch(at).then(() => true, () => false)); i++) {
      if (i > 120 || dev.exitCode !== null) throw new Error(`wrangler dev did not start:\n${said}`);
      await new Promise((r) => setTimeout(r, 500));
    }
  }, 120_000);
  afterAll(() => {
    // Wrangler starts the runtime as a child of its own.
    if (dev?.pid) process.kill(-dev.pid, 'SIGTERM');
    certs?.close();
  });

  it('refuses everyone without a sign-in for this app, for files too', async () => {
    const bad = [undefined, 'a.b.c', await token({ aud: ['another'] }), await token({ exp: 1 }), `${(await token()).slice(0, -8)}AAAAAAAA`];
    for (const jwt of bad) for (const p of ['/', '/index.html', '/view.js', '/any/page', '/__deploy/notes']) {
      const res = await ask(p, jwt);
      expect([p, res.status]).toEqual([p, 403]);
      expect(await res.text()).not.toMatch(/PAGE|CODE|SECRET/);
    }
  });

  it('serves the app to a person on the list', async () => {
    const jwt = await token();
    expect(await (await ask('/', jwt)).text()).toBe('<p>PAGE');
    expect(await (await ask('/any/page', jwt)).text()).toBe('<p>PAGE');
    const file = await ask('/view.js', jwt);
    expect(await file.text()).toBe('CODE');
    expect(file.headers.get('cache-control')).toBe('private, no-cache');
    expect(await (await ask('/__deploy/notes', jwt)).json()).toEqual([{ path: 'Chores/A.md', text: 'SECRET', mtime: 5 }]);
  });

  it('writes a note over the version it names, and no other', async () => {
    const jwt = await token();
    const put = (version: string) => ask('/__deploy/note', jwt, { method: 'PUT', headers: { origin: at }, body: JSON.stringify({ path: 'Chores/A.md', text: 'new', version }) });
    expect((await put('old')).status).toBe(409);
    expect((await put('v1')).status).toBe(200);
    expect(await (await ask('/__deploy/note?path=Chores/A.md', jwt)).json()).toMatchObject({ text: 'new' });
  });
});
