// The gateway in Cloudflare's own runtime and its D1, with the settings it goes online with, filled and compared by the
// steps of a move. Only with scripts/wrangler-dev.mjs; no account is used.
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { callOnce } from '../src/db/client';
import { keyList } from '../src/db/keys';
import type { Hosted } from '../src/db/host';
import { APP, newKey } from './db-stage';
import { FakeHost, stage } from './move-stage';
import { realGateway } from './move-real';

const { settings } = await import('../src/db/cloudflare');
const wrangler = process.env.WRANGLER;
const freePort = () => new Promise<number>((resolve) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address() as net.AddressInfo; s.close(() => resolve(port)); }); });
let dir: string;
let dev: ChildProcess | undefined;
let at: string;

/** Online the list is a secret. `wrangler dev` watches its settings file, and starts the Worker anew when it changes. */
const setKeys = (h: Pick<Hosted, 'keys'>) => {
  const c = settings({ app: APP, name: 'helenite-reading-list', project: 'a'.repeat(32) } as Hosted, '11111111-1111-4111-8111-111111111111');
  fs.writeFileSync(path.join(dir, 'wrangler.json'), JSON.stringify({ ...c, vars: { ...c.vars, KEYS: keyList(h.keys) } }));
};

describe.skipIf(!wrangler)('a database in Cloudflare’s runtime', () => {
  beforeAll(async () => {
    dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-db-')));
    const { pageScript } = await import('../build.config.mjs' as string);
    fs.writeFileSync(path.join(dir, 'worker.js'), await pageScript('db-worker'));
    setKeys({ keys: [] });
    const port = await freePort();
    at = `http://127.0.0.1:${port}/`;
    let said = '';
    dev = spawn(wrangler!, ['dev', '--local', '--config', 'wrangler.json', '--ip', '127.0.0.1', '--port', String(port)], { cwd: dir, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1', HOME: dir, XDG_CONFIG_HOME: dir }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    for (const s of [dev.stdout!, dev.stderr!]) s.on('data', (d) => (said += d));
    for (let i = 0; !(await fetch(at).then(() => true, () => false)); i++) {
      if (i > 120 || dev.exitCode !== null) throw new Error(`wrangler dev did not start:\n${said}`);
      await new Promise((r) => setTimeout(r, 500));
    }
  }, 120_000);
  afterAll(() => {
    if (dev?.pid) process.kill(-dev.pid, 'SIGTERM');
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  });
  it('lets no one in while no one is on the list', async () => {
    for (const key of [null, newKey()]) await expect(callOnce(at, 'state', {}, { key })).rejects.toMatchObject({ code: 'no-key' });
  });
  realGateway(() => ({ address: at, setKeys }), 'cloudflare', stage, FakeHost);
});
