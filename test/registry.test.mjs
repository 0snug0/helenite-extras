import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { entryProblem, toCatalog, validateEntry, validateMaintainer, CATEGORIES, compareVersions, releaseFiles } from '../packages/registry/src/index.js';
import { catalogText, readRegistry } from '../scripts/registry.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const good = { id: 'x', name: 'N', kind: 'plugin', description: 'D', author: 'A', repo: 'a/b' };

test('catalog.json is what registry/ generates (node scripts/registry.mjs generate)', () => {
  assert.equal(readFileSync(join(root, 'catalog.json'), 'utf8'), catalogText(root), 'catalog.json is stale: run node scripts/registry.mjs generate');
});

test("every registry file is valid, and maintainer.json names only entries that exist", () => {
  const { entries, maintainer, errors } = readRegistry(root);
  assert.deepEqual(errors, []);
  const ids = new Set(entries.map((e) => e.id));
  for (const id of [...Object.keys(maintainer.verified), ...maintainer.allowShadow]) assert.ok(ids.has(id), id);
});

test('an entry may carry categories, https screenshots and deprecated', () => {
  assert.deepEqual(validateEntry({ ...good, categories: ['Media'], screenshots: ['https://example.com/a.png'], deprecated: false }, 'x'), []);
});

test('a bad entry says why', () => {
  for (const [entry, why] of [
    [{ ...good, repo: 'nope' }, /owner\/name/],
    [{ ...good, id: 'y' }, /file name/],
    [{ ...good, extra: 1 }, /unknown field: extra/],
    [{ ...good, categories: 'Media' }, /categories/],
    [{ ...good, screenshots: ['http://example.com/a.png'] }, /https/],
    [{ ...good, screenshots: ['javascript:alert(1)'] }, /https/],
    [{ ...good, deprecated: 'yes' }, /deprecated/],
    [null, /not an object/],
  ]) assert.match(validateEntry(entry, 'x').join('; '), why);
  assert.match(validateEntry({ ...good, id: 'maintainer' }, 'maintainer').join(), /maintainer's file/);
});

test('maintainer.json takes verified versions and allowShadow ids, nothing else', () => {
  assert.deepEqual(validateMaintainer({ verified: { x: '1.0.0' }, allowShadow: ['x'] }), []);
  for (const bad of [null, {}, { verified: [], allowShadow: [] }, { verified: { x: 1 }, allowShadow: [] }, { verified: {}, allowShadow: ['Bad Id'] }, { verified: {}, allowShadow: [], badge: 1 }]) {
    assert.ok(validateMaintainer(bad).length > 0, JSON.stringify(bad));
  }
});

test('the catalog keeps only its own fields, orders by id and leaves out deprecated entries', () => {
  const catalog = toCatalog([
    { ...good, id: 'b', categories: ['Media'], screenshots: [] },
    { ...good, id: 'gone', deprecated: true },
    { ...good, id: 'a', deprecated: false },
  ]);
  assert.deepEqual(catalog, { version: 1, entries: [{ ...good, id: 'a' }, { ...good, id: 'b' }] });
});

test('generate writes catalog.json, and writes nothing when an entry is bad', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'registry-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'registry'));
  writeFileSync(join(dir, 'registry/x.json'), JSON.stringify(good));
  const script = join(root, 'scripts/registry.mjs');
  execFileSync('node', [script, 'generate', dir]);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'catalog.json'), 'utf8')), { version: 1, entries: [good] });
  writeFileSync(join(dir, 'registry/y.json'), '{ not json');
  writeFileSync(join(dir, 'catalog.json'), 'kept');
  const r = spawnSync('node', [script, 'generate', dir], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /registry\/y\.json/);
  assert.equal(readFileSync(join(dir, 'catalog.json'), 'utf8'), 'kept');
});

test('the fixture index.json has every field the Hub and Plugin Studio read', () => {
  const index = JSON.parse(readFileSync(join(root, 'packages/registry/fixtures/index.json'), 'utf8'));
  assert.equal(index.version, 1);
  assert.deepEqual([...new Set(index.entries.map((e) => e.badge))].sort(), ['community', 'official', 'verified']);
  for (const e of index.entries) {
    assert.equal(entryProblem(e.path ? { ...e, files: Object.keys(e.files) } : { ...e, files: undefined }), null, e.id);
    for (const k of ['version', 'released', 'license', 'minHelenite']) assert.ok(e[k] === null || typeof e[k] === 'string', `${e.id} ${k}`);
    assert.deepEqual(Object.keys(e.health).sort(), ['builtFromSource', 'dependencies', 'helenite', 'lastCommit', 'lastRelease', 'openIssues', 'sizeBytes', 'tests'], e.id);
    assert.deepEqual(Object.keys(e.health.helenite).sort(), ['current', 'range', 'supported'], e.id);
    assert.ok(e.health.builtFromSource === (e.path ? true : null), `${e.id}: built from source is yes for this repository's items only`);
    for (const c of e.capabilities) assert.ok(c.id && typeof c.detail === 'string' && ['declared', 'detected'].includes(c.source), e.id);
    for (const f of e.findings) assert.ok(['fail', 'warn'].includes(f.level) && f.rule && f.message && 'file' in f, e.id);
    for (const c of e.changelog) assert.ok(c.version && c.notes && 'date' in c, e.id);
    for (const hash of Object.values(e.files)) assert.match(hash, /^[0-9a-f]{64}$/, e.id);
  }
});

test('categories are from the fixed list', () => {
  const entry = { id: 'demo', name: 'Demo', kind: 'plugin', description: 'D', author: 'A', repo: 'a/demo' };
  assert.deepEqual(validateEntry({ ...entry, categories: CATEGORIES }), []);
  assert.match(validateEntry({ ...entry, categories: ['Games'] })[0], /categories must be from: Productivity/);
});

test('release files: a build folder, the root, or nothing built yet', () => {
  const names = (paths, kind) => releaseFiles(paths, kind).files.map((f) => f.path);
  assert.deepEqual(names(['manifest.json', 'src/a.ts', 'dist/main.js', 'dist/manifest.json', 'build.mjs'], 'plugin'), ['dist/main.js', 'dist/manifest.json']);
  assert.deepEqual(names(['manifest.json', 'main.js', 'styles.css', 'esbuild.config.mjs', 'x.test.js'], 'plugin'), ['main.js', 'manifest.json', 'styles.css']);
  assert.equal(releaseFiles(['manifest.json', 'src/main.ts'], 'plugin').built, false);
  assert.deepEqual(names(['app.md', 'src/App.jsx', 'vite.config.mjs', 'build/view.js', 'build/view.css'], 'app'), ['app.md', 'build/view.css', 'build/view.js']);
  assert.deepEqual(names(['app.md', 'view.js', 'core/a.js', 'tests/a.test.js', 'README.md', 'node_modules/x/i.js'], 'app'), ['app.md', 'core/a.js', 'view.js']);
  assert.equal(releaseFiles(['app.md', 'src/App.jsx'], 'app').built, false);
});

test('versions compare as numbers, a pre-release before its release', () => {
  assert.equal(compareVersions('2.10.0', '2.9.0'), 1);
  assert.equal(compareVersions('1.0.0', '1.0.0'), 0);
  assert.equal(compareVersions('1.0.0-beta.2', '1.0.0'), -1);
});
