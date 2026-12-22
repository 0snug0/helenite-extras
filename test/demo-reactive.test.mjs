// The made-up vault and app of the `reactive` video (scripts/demo-reactive.mjs). Filming needs Helenite, so it is not
// tested here.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { APP_ID, makeVault, NOTE } from '../scripts/demo-reactive/vault.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

test('the vault has its books, note and app, in the asked colour scheme', async (t) => {
  const work = mkdtempSync(join(tmpdir(), 'demo-reactive-'));
  t.after(() => rmSync(work, { recursive: true, force: true }));
  for (const [scheme, theme] of [['light', 'moonstone'], ['dark', 'obsidian']]) {
    const { vault } = await makeVault(join(work, scheme), scheme);
    assert.equal(JSON.parse(readFileSync(join(vault, '.helenite/config.json'), 'utf8')).appearance.theme, theme);
    assert.ok(readdirSync(join(vault, 'Books')).length >= 3);
    assert.ok(existsSync(join(vault, NOTE)));
    const app = join(vault, 'Apps/Reading tracker');
    assert.match(readFileSync(join(app, 'app.md'), 'utf8'), new RegExp(`^id: ${APP_ID}$`, 'm'));
    assert.match(readFileSync(join(app, 'ui-kit.js'), 'utf8'), /responsive/);
  }
});

test('the app passes the design check', () => {
  const out = spawnSync(process.execPath, [join(root, 'scripts/design-check.mjs'), join(root, 'scripts/demo-reactive/app')], { encoding: 'utf8' });
  assert.equal(out.status, 0, out.stdout + out.stderr);
});
