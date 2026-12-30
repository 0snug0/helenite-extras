// Links a scaffolded project's dependencies to what this workspace has installed, for the tests that build one.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, realpathSync, symlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Where `pnpm install` put what a scaffolded project asks for: the workspace packages that depend on the same things.
const HOMES = ['packages/create-helenite', 'packages/helenite-docs-app', 'packages/helenite-site-app', 'packages/community-hub', '.'].map((p) => join(root, p));

/** The folder of an installed package, found from the workspace packages; null when none has it. */
export function packageDir(name) {
  for (const home of HOMES) {
    const at = join(home, 'node_modules', name);
    if (existsSync(join(at, 'package.json'))) return realpathSync(at);
  }
  return null;
}

/**
 * Stands in for `npm install`, which needs the network: links every dependency the project's package.json names to
 * the copy this workspace has, and `vite` into .bin. A `file:` dependency is linked to the folder it names.
 */
export function linkDependencies(dir) {
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const modules = join(dir, 'node_modules');
  for (const [name, spec] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
    // Types only: the build leaves `obsidian` to the app (build.mjs marks it external).
    if (name === 'obsidian') continue;
    const from = spec.startsWith('file:') ? spec.slice('file:'.length) : packageDir(name);
    assert.ok(from && existsSync(from), `${name} (${spec}) is not installed in this workspace`);
    mkdirSync(dirname(join(modules, name)), { recursive: true });
    symlinkSync(from, join(modules, name));
  }
  const vite = packageDir('vite');
  if (vite && pkg.devDependencies?.vite) {
    mkdirSync(join(modules, '.bin'), { recursive: true });
    const { bin: bins } = createRequire(join(vite, 'package.json'))('./package.json');
    symlinkSync(join(vite, typeof bins === 'string' ? bins : bins.vite), join(modules, '.bin/vite'));
  }
}
