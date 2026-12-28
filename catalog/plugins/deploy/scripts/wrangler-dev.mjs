// Runs a command with Cloudflare's own tool at hand, so the Worker is tested in the runtime it goes online in:
//   node scripts/wrangler-dev.mjs npx vitest run test/workerd.test.ts
// Everything is local: `wrangler dev --local` and `wrangler d1 execute --local`, with no account and no sign-in.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const VERSION = '4.177.0';
const [command, ...args] = process.argv.slice(2);
if (!command) throw new Error('Name the command to run.');
const dir = path.join(os.tmpdir(), `helenite-wrangler-${VERSION}`);
const bin = path.join(dir, 'node_modules/.bin/wrangler');
if (!fs.existsSync(bin)) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), '{"private":true}');
  const { status } = spawnSync('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', `wrangler@${VERSION}`], { cwd: dir, stdio: 'inherit' });
  if (status) throw new Error('Wrangler could not be installed.');
}
const child = spawn(command, args, { stdio: 'inherit', env: { ...process.env, WRANGLER: bin } });
child.on('exit', (code) => process.exit(code ?? 1));
