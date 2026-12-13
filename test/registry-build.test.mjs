// The registry's readers and command: a made-up repository folder, and a made-up GitHub and osv.dev. No network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { MAX_FILE_BYTES } from '../packages/registry/src/index.js';
import { check, report } from '../scripts/registry.mjs';

const manifest = (id) => JSON.stringify({ id, name: id, version: '1.0.0', permissions: [] });
const lock = JSON.stringify({ packages: { 'node_modules/bad': { version: '1.0.0' }, 'node_modules/fine': { version: '2.0.0' } } });
const common = { name: 'N', description: 'D', author: 'A', kind: 'plugin' };

function repository(t, entries, files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'registry-build-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const all = { 'registry/maintainer.json': '{"verified":{},"allowShadow":[]}', ...files };
  for (const e of entries) all[`registry/${e.id}.json`] = JSON.stringify({ ...common, ...e });
  for (const [name, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return root;
}

/** Answers the URLs it is given (by their ending), 404 for others, and records what it was asked. */
function fakeFetch(routes) {
  const asked = [];
  const fetch = async (url, options = {}) => {
    asked.push({ url, options });
    const hit = Object.entries({ 'community-plugins.json': [{ id: 'taken' }], ...routes }).find(([end]) => url.endsWith(end));
    if (!hit) return new Response('', { status: 404 });
    const [, body] = hit;
    if (typeof body === 'number') return new Response('', { status: body });
    return new Response(typeof body === 'string' ? body : JSON.stringify(body));
  };
  return { fetch, asked };
}

const release = (assets) => [{ tag_name: 'v1.0.0', published_at: '2026-12-01T00:00:00Z', body: 'First.', assets: assets.map((a) => ({ size: 10, browser_download_url: `https://dl.example.com/${a.name}`, ...a })) }];
const github = {
  '/repos/a/demo': { default_branch: 'main', license: { spdx_id: 'MIT' } },
  '/repos/a/demo/releases?per_page=20': release([{ name: 'manifest.json' }, { name: 'main.js' }]),
  '/git/trees/v1.0.0?recursive=1': { tree: [{ path: 'package-lock.json' }, { path: 'src/main.ts' }, { path: 'test/a.test.ts' }] },
  '/contents/package-lock.json?ref=v1.0.0': lock,
  '/manifest.json': manifest('demo'),
  '/main.js': 'module.exports = {};',
  '/querybatch': { results: [{ vulns: [{ id: 'GHSA-1' }] }, {}] },
};
const demo = { id: 'demo', repo: 'a/demo' };
const now = new Date('2026-12-12T00:00:00Z');

test('a repo entry is read from its latest release, and nothing but GETs and osv.dev is asked', async (t) => {
  const { fetch, asked } = fakeFetch(github);
  const result = await check(repository(t, [demo]), [], { fetch, token: 'token', now });
  assert.equal(result.failed, false, report(result));
  const [entry] = result.index.entries;
  assert.equal(entry.version, '1.0.0');
  assert.equal(entry.license, 'MIT');
  assert.deepEqual(entry.changelog, [{ version: '1.0.0', date: '2026-12-01T00:00:00Z', notes: 'First.' }]);
  assert.deepEqual(entry.health, { sizeBytes: manifest('demo').length + 20, dependencies: { total: 2, vulnerable: ['bad@1.0.0'] }, lastRelease: '2026-12-01T00:00:00Z', tests: true });
  assert.deepEqual(entry.findings.map((f) => f.rule), ['vulnerable-dependency']);
  assert.deepEqual(asked.filter((a) => a.options.method === 'POST').map((a) => a.url), ['https://api.osv.dev/v1/querybatch']);
  assert.ok(asked.filter((a) => a.url.startsWith('https://dl.')).every((a) => !a.options.headers.authorization), 'the token is not sent to downloads');
});

test('osv.dev not answering means dependencies were not checked', async (t) => {
  const { fetch } = fakeFetch({ ...github, '/querybatch': 500 });
  const result = await check(repository(t, [demo]), [], { fetch, now });
  assert.equal(result.index.entries[0].health.dependencies, null);
  assert.equal(result.failed, false);
});

test('no repository, no release and an oversized asset fail; a rate limit throws', async (t) => {
  const root = repository(t, [demo]);
  const run = (routes) => check(root, [], { fetch: fakeFetch(routes).fetch, now });
  const failing = async (routes) => (await run(routes)).index.entries[0].findings.filter((f) => f.level === 'fail').map((f) => f.rule);
  assert.deepEqual(await failing({}), ['repo-not-found']);
  assert.deepEqual(await failing({ ...github, '/repos/a/demo/releases?per_page=20': [] }), ['no-release']);
  const huge = release([{ name: 'manifest.json' }, { name: 'main.js', size: MAX_FILE_BYTES + 1 }]);
  assert.deepEqual(await failing({ ...github, '/repos/a/demo/releases?per_page=20': huge }), ['file-too-big']);
  assert.deepEqual(await failing({ ...github, '/repos/a/demo': 451 }), ['unreachable']);
  await assert.rejects(run({ ...github, '/repos/a/demo': 429 }), /429/);
  await assert.rejects(run({ ...github, '/repos/a/demo': 502 }), /502/);
  const heavy = release(Array.from({ length: 5 }, (_, i) => ({ name: `${i}.bin`, size: MAX_FILE_BYTES })));
  assert.deepEqual(await failing({ ...github, '/repos/a/demo/releases?per_page=20': heavy }), ['release-too-big']);
  await assert.rejects(run({ ...github, 'community-plugins.json': 500 }), /community plugin list/);
});

test('a path entry is read from the folder, with its lockfile and license; a link is refused', async (t) => {
  const listed = { id: 'demo', path: 'catalog/plugins/demo/dist', files: ['manifest.json', 'main.js'] };
  const files = {
    'catalog/plugins/demo/dist/manifest.json': manifest('demo'),
    'catalog/plugins/demo/dist/main.js': 'module.exports = {};',
    'catalog/plugins/demo/package-lock.json': lock,
    'catalog/plugins/demo/test/a.test.ts': '',
    LICENSE: 'MIT',
  };
  const { fetch } = fakeFetch({ '/querybatch': { results: [{}, {}] } });
  const root = repository(t, [listed], files);
  const result = await check(root, ['demo'], { fetch, now });
  const [entry] = result.index.entries;
  assert.deepEqual(entry.findings, []);
  assert.equal(entry.badge, 'official');
  assert.equal(entry.license, 'LICENSE');
  assert.equal(entry.health.tests, true);
  assert.deepEqual(entry.health.dependencies, { total: 2, vulnerable: [] });
  rmSync(join(root, 'catalog/plugins/demo/dist/main.js'));
  symlinkSync('/etc/hosts', join(root, 'catalog/plugins/demo/dist/main.js'));
  assert.ok((await check(root, ['demo'], { fetch, now })).index.entries[0].findings.some((f) => f.rule === 'not-a-file'));
});

test('check fails on a bad or unknown entry, and only the asked entries count', async (t) => {
  const root = repository(t, [demo], { 'registry/broken.json': '{' });
  const { fetch } = fakeFetch(github);
  assert.equal((await check(root, ['demo'], { fetch, now })).failed, false);
  assert.match(report(await check(root, ['broken'], { fetch, now })), /FAIL registry\/broken\.json/);
  assert.match(report(await check(root, ['nope'], { fetch, now })), /there is no such entry/);
  assert.equal((await check(root, [], { fetch, now })).failed, true);
});

test('a missing maintainer.json fails, and a manifest cannot start a log line', async (t) => {
  const { fetch } = fakeFetch({ ...github, '/manifest.json': JSON.stringify({ id: 'x\n::error::y', name: 'n', version: '1.0.0' }) });
  const root = repository(t, [demo]);
  assert.doesNotMatch(report(await check(root, [], { fetch, now })), /^\s*::/m);
  rmSync(join(root, 'registry/maintainer.json'));
  const result = await check(root, [], { fetch, now });
  assert.equal(result.failed, true);
  assert.match(report(result), /maintainer\.json: is missing/);
});
