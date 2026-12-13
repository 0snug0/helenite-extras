// The release (scripts/release-files.mjs, release-artifact.mjs): its version, the build output it requires, and an
// artifact that carries every file the catalog installs and every file Helenite's packaging stages.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { builtFiles, catalogGaps, releaseVersion, shippedFiles } from '../scripts/release-files.mjs';
import { packRelease } from '../scripts/release-artifact.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const built = existsSync(join(root, 'templates/work-home/Apps/Home/view.js')) && existsSync(join(root, 'packages/create-helenite/vendor/ui-kit.js'));
const notBuilt = !built && 'not built: run pnpm build:release';

function repo(t, files) {
  const dir = mkdtempSync(join(tmpdir(), 'extras-release-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), text);
  }
  return dir;
}

test('the version is major.minor from package.json, then the commit count; the environment can override it', (t) => {
  const dir = repo(t, { 'package.json': JSON.stringify({ version: '0.2.0' }) });
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir });
  git('init', '-q');
  git('add', '.');
  git('commit', '-qm', 'one');
  git('commit', '-qm', 'two', '--allow-empty');
  assert.equal(releaseVersion(dir, {}), '0.2.2');
  assert.equal(releaseVersion(dir, { HELENITE_EXTRAS_VERSION: '9.9.9' }), '9.9.9');
});

test('a checkout without its build is refused, naming what is missing', (t) => {
  const dir = repo(t, { 'catalog/plugins/p/manifest.json': '{}', 'Apps/A/app.md': 'x' });
  assert.throws(() => builtFiles(dir), /not built: catalog\/plugins\/p\/dist\/main\.js.*Apps\/A\/view\.js/);
});

test('a catalog entry naming a file the release lacks is reported', (t) => {
  const dir = repo(t, { 'catalog.json': JSON.stringify({ entries: [{ id: 'x', path: 'catalog/plugins/x/dist', files: ['main.js', 'manifest.json'] }, { id: 'r', repo: 'a/b' }] }) });
  assert.deepEqual(catalogGaps(dir, ['catalog/plugins/x/dist/main.js']), ['x: catalog/plugins/x/dist/manifest.json']);
});

test('the release carries the catalog, the built apps, the agent plugin and the scaffolder', { skip: notBuilt }, () => {
  const files = new Set(shippedFiles(root));
  for (const f of ['catalog.json', 'catalog/plugins/helenite-kanban/dist/main.js', 'Apps/Plugin Studio/view.js', 'templates/work-home/Apps/Home/view.js', 'templates/movie-tv/Apps/Media/view.js', 'packages/helenite-cc/.claude-plugin/plugin.json', 'packages/base-theme/dist/design-system.css', 'packages/create-helenite/bin.mjs', 'packages/create-helenite/vendor/ui-kit.js', 'packages/create-helenite/templates/plugin/test/settings.test.ts']) {
    assert.ok(files.has(f), f);
  }
  assert.ok(![...files].some((f) => f.startsWith('packages/helenite-cc/test/') || f.includes('node_modules/')));
  // It would run a build from packages/, which the artifact leaves out.
  assert.ok(![...files].some((f) => /^Apps\/[^/]+\/package\.json$/.test(f)));
  assert.deepEqual(catalogGaps(root, [...files]), []);
});

test('the artifact is one folder named for the version, with a checksum that matches', { skip: notBuilt }, (t) => {
  const out = mkdtempSync(join(tmpdir(), 'extras-artifact-'));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  const r = packRelease({ version: '1.2.3', out });
  assert.equal(r.asset, 'helenite-extras-1.2.3.tar.gz');
  assert.match(readFileSync(join(out, `${r.asset}.sha256`), 'utf8'), new RegExp(`^${r.sha256}  ${r.asset}\\n$`));
  const list = execFileSync('tar', ['-tzf', join(out, r.asset)], { encoding: 'utf8' }).split('\n').filter(Boolean);
  assert.ok(list.every((p) => p.startsWith('helenite-extras-1.2.3/')));
  assert.ok(list.includes('helenite-extras-1.2.3/release.json'));
  assert.throws(() => packRelease({ version: 'nope', out }), /not a version/);
});
