// create-helenite --submit: what it prints for a good folder, a failing one and a listed entry, with GitHub and the Hub
// stood in for, from the checkout and from a packed copy.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { submit } from '../packages/create-helenite/submit.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tool = join(root, 'packages/create-helenite');

function project(t, files, at = 'demo') {
  const dir = mkdtempSync(join(tmpdir(), 'submit-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, at, name)), { recursive: true });
    writeFileSync(join(dir, at, name), text);
  }
  return { dir, path: join(dir, at) };
}
const PLUGIN = {
  'manifest.json': JSON.stringify({ id: 'demo', name: 'Demo', version: '1.0.0', description: 'D', permissions: [] }),
  'main.js': 'module.exports = {};',
  LICENSE: 'MIT',
};

/** GitHub and the Hub: `listed` is the entry file on GitHub, `assets` the latest release's. */
function fetcher({ listed = null, assets = ['manifest.json', 'main.js'], ids = [], offline = false } = {}) {
  return async (url) => {
    if (offline) throw new Error('offline');
    const answer = (body, status = 200) => ({ status, ok: status < 400, json: async () => body });
    if (url.startsWith('https://raw.githubusercontent.com/')) return listed ? answer(listed) : answer(null, 404);
    if (url.endsWith('community-ids.json')) return answer(ids);
    if (url.startsWith('https://api.github.com/')) return answer(assets ? [{ tag_name: 'v1.0.0', assets: assets.map((name) => ({ name })) }] : []);
    throw new Error(url);
  };
}

async function run(path, given = {}, options = {}) {
  const lines = [];
  const code = await submit(path, given, { fetch: fetcher(options), log: (l) => lines.push(l), token: null });
  return { code, out: lines.join('\n') };
}
const GIVEN = { repo: 'sam/demo', category: 'Writing' };
const valueOf = (out) => JSON.parse(decodeURIComponent(/new\/main\?filename=registry\/demo\.json&value=(\S+)/.exec(out)[1]));

test('a good folder prints the entry and a link that creates it', async (t) => {
  const { path } = project(t, PLUGIN);
  const { code, out } = await run(path, GIVEN);
  assert.equal(code, 0, out);
  assert.deepEqual(valueOf(out), { id: 'demo', name: 'Demo', kind: 'plugin', description: 'D', author: 'sam', categories: ['Writing'], repo: 'sam/demo' });
  assert.doesNotMatch(out, /edit\/main/);
});

test('the repository and author default to the origin remote', async (t) => {
  const { path } = project(t, PLUGIN);
  execFileSync('git', ['init', '-q', path]);
  execFileSync('git', ['-C', path, 'remote', 'add', 'origin', 'git@github.com:kim/demo.git']);
  const { code, out } = await run(path, { category: 'Media' });
  assert.equal(code, 0, out);
  assert.equal(valueOf(out).repo, 'kim/demo');
  assert.equal(valueOf(out).author, 'kim');
});

test('a failed check prints the findings, no link, and exits 1', async (t) => {
  const { path } = project(t, { ...PLUGIN, 'main.js': "const k = 'AKIAABCDEFGHIJKLMNOP';" });
  const { code, out } = await run(path, {});
  assert.equal(code, 1);
  assert.match(out, /Failed: Hard-coded secret \(main\.js\)/);
  assert.match(out, /Pass --repo owner\/name/);
  assert.match(out, /--category, one of: Productivity, Writing/);
  assert.doesNotMatch(out, /github\.com\/0snug0/);
});

test('unbuilt source, a taken id and a release without its files each fail', async (t) => {
  const source = project(t, { 'manifest.json': PLUGIN['manifest.json'], 'src/main.ts': 'export {}' });
  assert.match((await run(source.path, GIVEN)).out, /Build the project first\./);
  const { path } = project(t, PLUGIN);
  assert.match((await run(path, GIVEN, { ids: ['demo'] })).out, /Replaces a community plugin/);
  assert.match((await run(path, GIVEN, { assets: ['manifest.json'] })).out, /lacks main\.js/);
  assert.match((await run(path, GIVEN, { assets: null })).out, /has no GitHub release/);
});

test('a listed entry keeps what was not given, and gets the edit link', async (t) => {
  const { path } = project(t, PLUGIN);
  const listed = { id: 'demo', name: 'Demo', kind: 'plugin', description: 'Old words', author: 'Sam', repo: 'sam/demo', categories: ['Writing', 'Media'], screenshots: ['https://e.com/a.png'], deprecated: true };
  const { code, out } = await run(path, { author: 'Sam B' }, { listed, ids: ['demo'] });
  assert.equal(code, 0, out);
  assert.match(out, /edit\/main\/registry\/demo\.json/);
  assert.doesNotMatch(out, /new\/main/);
  assert.deepEqual(JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)), { ...listed, author: 'Sam B' });
  const cleared = await run(path, { screenshots: [], category: 'Appearance' }, { listed });
  assert.doesNotMatch(cleared.out, /screenshots/);
  assert.match(cleared.out, /"Appearance",\s+"Media"/);
});

test('offline it still prints the link, and the edit link beside it', async (t) => {
  const { path } = project(t, PLUGIN);
  const { code, out } = await run(path, GIVEN, { offline: true });
  assert.equal(code, 0, out);
  assert.match(out, /new\/main/);
  assert.match(out, /edit\/main/);
  assert.match(out, /not checked/);
});

test('an item of helenite-extras is listed by its folder, under catalog/ or templates/ only', async (t) => {
  const manifest = JSON.stringify({ id: 'demo', name: 'Demo', version: '1.0.0', description: 'D', author: 'Helenite', permissions: [] });
  const files = { 'manifest.json': manifest, 'dist/manifest.json': manifest, 'dist/main.js': '1;' };
  const { dir, path } = project(t, files, 'catalog/plugins/demo');
  writeFileSync(join(dir, 'package.json'), '{"name":"helenite-extras"}');
  writeFileSync(join(dir, 'LICENSE'), 'MIT');
  const { code, out } = await run(path, { category: 'Media' });
  assert.equal(code, 0, out);
  assert.doesNotMatch(out, /No license/);
  assert.deepEqual(valueOf(out), { id: 'demo', name: 'Demo', kind: 'plugin', description: 'D', author: 'Helenite', categories: ['Media'], path: 'catalog/plugins/demo/dist', files: ['main.js', 'manifest.json'] });
});

test('the command line refuses a folder with nothing to list and unknown flags', (t) => {
  const { path } = project(t, { 'notes.md': '# x' });
  const bin = join(tool, 'bin.mjs');
  const nothing = spawnSync(process.execPath, [bin, '--submit', path], { encoding: 'utf8' });
  assert.equal(nothing.status, 1);
  assert.match(nothing.stderr, /has nothing to list/);
  const flag = spawnSync(process.execPath, [bin, '--submit', path, '--template', 'app'], { encoding: 'utf8' });
  assert.equal(flag.status, 1);
  assert.match(flag.stderr, /unknown option --template/);
});

test('a packed copy, away from this checkout, checks the same', { skip: !existsSync(join(root, 'node_modules')) && 'run pnpm install' }, async (t) => {
  execFileSync(process.execPath, [join(tool, 'vendor.mjs')], { stdio: 'pipe' });
  const away = mkdtempSync(join(tmpdir(), 'submit-pack-'));
  t.after(() => rmSync(away, { recursive: true, force: true }));
  for (const f of ['submit.mjs', 'vendor']) cpSync(join(tool, f), join(away, 'create-helenite', f), { recursive: true });
  const packed = await import(pathToFileURL(join(away, 'create-helenite/submit.mjs')).href);
  const { path } = project(t, PLUGIN);
  const lines = [];
  assert.equal(await packed.submit(path, GIVEN, { fetch: fetcher(), log: (l) => lines.push(l), token: null }), 0, lines.join('\n'));
  assert.equal(valueOf(lines.join('\n')).repo, 'sam/demo');
});
