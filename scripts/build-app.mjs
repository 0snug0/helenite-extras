// Builds one folder of Apps/ from its source in packages/. It is what that folder's `npm run build` runs, so Helenite's
// Reload (and its build after a merge) makes view.js and view.css in a clone that has neither.
// Usage: node scripts/build-app.mjs <folder under packages/>
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'packages', process.argv[2] ?? '');
if (!process.argv[2] || !existsSync(join(source, 'package.json'))) throw new Error('usage: node scripts/build-app.mjs <folder under packages/>');

const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });

// Only when nothing is installed: inside Helenite's own repository these packages belong to its workspace, and an
// install from here would replace its links. --ignore-scripts leaves out the root `prepare`, which builds every app.
if (!existsSync(join(source, 'node_modules'))) run('pnpm', ['install', '--frozen-lockfile', '--ignore-scripts'], root);
// npm, not pnpm: it runs the script without checking the workspace's install first.
run('npm', ['run', 'build'], source);
