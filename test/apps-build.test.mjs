// Every folder of Apps/ builds itself: its package.json is the build step Helenite's Reload runs, pointing at the source
// package whose Vite build writes into that folder. Without it a clone shows "failed to fetch view.js" with no way out.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const json = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const apps = readdirSync(join(root, 'Apps'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

test('each app folder has a build step naming the source package that `pnpm install` builds too', () => {
  const prepare = json('package.json').scripts.prepare;
  assert.ok(apps.length > 0);
  for (const app of apps) {
    const m = /^node \.\.\/\.\.\/scripts\/build-app\.mjs ([a-z-]+)$/.exec(json(`Apps/${app}/package.json`).scripts.build);
    assert.ok(m, app);
    assert.ok(existsSync(join(root, 'packages', m[1], 'vite.config.mjs')), `${app}: no packages/${m[1]}`);
    assert.ok(prepare.includes(`--filter ${json(`packages/${m[1]}/package.json`).name} `), `${app} is not built by prepare`);
  }
});
