// The same as d1.test.ts in Cloudflare's own D1, run on this computer by wrangler: `pnpm test:d1`. No account is used.
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe } from 'vitest';
import { suite } from './d1-suite';

const wrangler = process.env.WRANGLER;
const WORKER = `export default { async fetch(request, env) {
  const { sql, params } = await request.json();
  try {
    return Response.json({ results: (await env.DB.prepare(sql).bind(...params).all()).results });
  } catch (e) {
    return Response.json({ error: e.message });
  }
} };`;
let dir: string;
let dev: ChildProcess;
let at: string;

const freePort = () => new Promise<number>((resolve) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address() as net.AddressInfo; s.close(() => resolve(port)); }); });

describe.skipIf(!wrangler)('Cloudflare’s local D1', () => {
  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bases-d1-'));
    fs.writeFileSync(path.join(dir, 'worker.mjs'), WORKER);
    fs.writeFileSync(path.join(dir, 'wrangler.json'), JSON.stringify({ name: 'bases-test', main: 'worker.mjs', compatibility_date: '2026-01-01', d1_databases: [{ binding: 'DB', database_name: 'bases', database_id: 'local' }] }));
    const port = await freePort();
    at = `http://127.0.0.1:${port}`;
    const env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', HOME: dir, XDG_CONFIG_HOME: dir };
    dev = spawn(wrangler!, ['dev', '--local', '--ip', '127.0.0.1', '--port', String(port)], { cwd: dir, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let said = '';
    dev.stdout!.on('data', (d) => (said += d));
    dev.stderr!.on('data', (d) => (said += d));
    for (let i = 0; ; i++) {
      if (await fetch(at, { method: 'POST', body: '{"sql":"SELECT 1","params":[]}' }).then((r) => r.ok, () => false)) return;
      if (i > 200 || dev.exitCode !== null) throw new Error(`wrangler did not start: ${said.slice(-2000)}`);
      await new Promise((r) => setTimeout(r, 250));
    }
  }, 90_000);
  afterAll(async () => {
    if (dev?.pid && dev.exitCode === null) {
      const gone = new Promise((r) => dev.once('exit', r));
      process.kill(-dev.pid, 'SIGTERM');
      await gone;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  });
  suite('an online base (D1)', () => async (sql, params) => {
    const got = (await (await fetch(at, { method: 'POST', body: JSON.stringify({ sql, params }) })).json()) as { results?: unknown[]; error?: string };
    if (got.error) throw new Error(got.error);
    return got.results!;
  });
});
