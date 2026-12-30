// Runs a command with Supabase's own local stack beside it, so the tables' rules are tested as Supabase reads them:
//   node scripts/supabase-stack.mjs npx vitest run test/supabase-stack.test.ts
// With `--function <name> <file>` first, that file is served as an Edge Function too, read again for each request.
// It needs a container runtime: `podman` when it is there (its socket is used, and Docker is never started), else the one
// DOCKER_HOST or the default socket names. No Supabase account is used.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const CLI = 'supabase@3.8.0';
const given = process.argv.slice(2);
const fn = given[0] === '--function' ? { name: given[1], file: given[2] } : null;
const [command, ...args] = fn ? given.slice(3) : given;
if (!command) throw new Error('Name the command to run.');

const env = { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1' };
for (const name of Object.keys(env)) if (/^SUPABASE_(ACCESS_TOKEN|PROJECT_ID|DB_PASSWORD|PROFILE|WORKDIR|ENV)$/.test(name)) delete env[name];
let engine = 'docker';
if (!env.DOCKER_HOST) {
  try {
    const socket = execFileSync('podman', ['machine', 'inspect', '--format', '{{.ConnectionInfo.PodmanSocket.Path}}'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (socket) [env.DOCKER_HOST, engine] = [`unix://${socket}`, 'podman'];
  } catch {
    // No podman machine: the default socket.
  }
}
const free = () => new Promise((resolve) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = s.address();
    s.close(() => resolve(port));
  });
});
const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'helenite-supabase-')));
const [api, db, shadow] = [await free(), await free(), await free()];
const id = path.basename(dir).toLowerCase();
fs.mkdirSync(path.join(dir, 'supabase'));
fs.writeFileSync(path.join(dir, 'supabase/config.toml'), `project_id = "${id}"
[api]
port = ${api}
[db]
port = ${db}
shadow_port = ${shadow}
${fn ? `[functions.${fn.name}]\nverify_jwt = false\n[edge_runtime]\npolicy = "oneshot"\n` : ''}[auth]
site_url = "http://localhost:3000"
additional_redirect_urls = ["https://good.netlify.app/"]
`);
if (fn) {
  const to = path.join(dir, 'supabase/functions', fn.name);
  fs.mkdirSync(to, { recursive: true });
  fs.copyFileSync(fn.file, path.join(to, 'index.ts'));
}
// The tool itself, without npx in front of every call.
const tool = execFileSync('npm', ['exec', '--yes', `--package=${CLI}`, '-c', 'command -v supabase'], { env, encoding: 'utf8' }).trim();
const supabase = (...a) => execFileSync(tool, [...a, '--agent', 'no'], { cwd: dir, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
let stopped = false;
const stop = () => {
  if (stopped) return;
  stopped = true;
  try {
    // `stop --no-backup` would delete the volumes too, with a filter podman does not know. These are only this run's.
    supabase('stop');
    const volumes = execFileSync(engine, ['volume', 'ls', '--quiet', '--filter', `label=com.supabase.cli.project=${id}`], { env, encoding: 'utf8' }).split('\n').filter(Boolean);
    if (volumes.length) execFileSync(engine, ['volume', 'rm', ...volumes], { env, stdio: 'ignore' });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => (stop(), process.exit(1)));

let code = 1;
try {
  supabase('start', '--exclude', `realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,${fn ? '' : 'edge-runtime,'}logflare,vector,supavisor`);
  const out = supabase('status', '--output', 'json');
  const status = JSON.parse(out.slice(out.indexOf('{')));
  const child = spawn(command, args, {
    stdio: 'inherit',
    env: { ...env, STACK_URL: status.API_URL, STACK_KEY: status.PUBLISHABLE_KEY, STACK_SECRET: status.JWT_SECRET, STACK_DB: status.DB_URL, STACK_CLI: tool, STACK_DIR: dir },
  });
  code = await new Promise((resolve) => child.on('exit', (c) => resolve(c ?? 1)));
} finally {
  stop();
}
process.exit(code);
