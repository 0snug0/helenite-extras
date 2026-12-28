// The registry's readers and command: a made-up repository folder, and a made-up GitHub and osv.dev. No network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { MAX_FILE_BYTES, MAX_README } from '../packages/registry/src/index.js';
import { check, report } from '../scripts/registry.mjs';
import { noteOf, readLocal } from '../scripts/registry/local.mjs';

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
  'is%3Aopen&per_page=1': { total_count: 4 },
  '/repos/a/demo/commits?per_page=1': [{ commit: { committer: { date: '2026-12-10T00:00:00Z' } } }],
};
const demo = { id: 'demo', repo: 'a/demo' };
const now = new Date('2026-12-12T00:00:00Z');

const signals = { helenite: { range: null, current: '0.1.0', supported: true }, openIssues: 4, lastCommit: '2026-12-10T00:00:00Z', builtFromSource: null };

test('a repo entry is read from its latest release, and nothing but GETs and osv.dev is asked', async (t) => {
  const { fetch, asked } = fakeFetch(github);
  const result = await check(repository(t, [demo]), [], { fetch, token: 'token', now, heleniteVersion: '0.1.0' });
  assert.equal(result.failed, false, report(result));
  const [entry] = result.index.entries;
  assert.equal(entry.version, '1.0.0');
  assert.equal(entry.license, 'MIT');
  assert.deepEqual(entry.changelog, [{ version: '1.0.0', date: '2026-12-01T00:00:00Z', notes: 'First.' }]);
  assert.deepEqual(entry.health, { sizeBytes: manifest('demo').length + 20, dependencies: { total: 2, vulnerable: ['bad@1.0.0'] }, lastRelease: '2026-12-01T00:00:00Z', tests: true, ...signals });
  assert.deepEqual(entry.findings.map((f) => f.rule), ['vulnerable-dependency']);
  assert.ok(asked.some((a) => a.url === 'https://api.github.com/search/issues?q=repo%3Aa%2Fdemo%20is%3Aissue%20is%3Aopen&per_page=1'), 'issues are counted without pull requests');
  assert.deepEqual(asked.filter((a) => a.options.method === 'POST').map((a) => a.url), ['https://api.osv.dev/v1/querybatch']);
  assert.ok(asked.filter((a) => a.url.startsWith('https://dl.')).every((a) => !a.options.headers.authorization), 'the token is not sent to downloads');
});

test('osv.dev not answering means dependencies were not checked', async (t) => {
  const { fetch } = fakeFetch({ ...github, '/querybatch': 500 });
  const result = await check(repository(t, [demo]), [], { fetch, now });
  assert.equal(result.index.entries[0].health.dependencies, null);
  assert.equal(result.failed, false);
});

test('a signal GitHub does not answer is not checked, and the scan goes on', async (t) => {
  const root = repository(t, [demo]);
  const health = async (routes) => (await check(root, [], { fetch: fakeFetch(routes).fetch, now, heleniteVersion: '0.1.0' })).index.entries[0].health;
  // A rate limit on the search and an outage on the commits: neither stops the index, unlike the release files.
  const missed = await health({ ...github, 'is%3Aopen&per_page=1': 403, '/repos/a/demo/commits?per_page=1': 502 });
  assert.equal(missed.openIssues, null);
  assert.equal(missed.lastCommit, null);
  assert.equal(missed.lastRelease, '2026-12-01T00:00:00Z');
  // A repository with issues switched off has none to count.
  assert.equal((await health({ ...github, '/repos/a/demo': { has_issues: false } })).openIssues, null);
  // The range comes from the release's manifest, never from the entry file.
  const ranged = { ...github, '/manifest.json': JSON.stringify({ id: 'demo', name: 'demo', version: '1.0.0', permissions: [], helenite: '^0.2.0' }) };
  assert.deepEqual((await health(ranged)).helenite, { range: '^0.2.0', current: '0.1.0', supported: false });
  const typed = repository(t, [{ ...demo, health: { openIssues: 0 } }]);
  assert.equal((await check(typed, [], { fetch: fakeFetch(github).fetch, now })).failed, true, 'an entry file cannot carry a signal');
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
  // Built here from its source; this repository's issues are not the item's; the folder is not a git checkout.
  assert.equal(entry.health.builtFromSource, true);
  assert.equal(entry.health.openIssues, null);
  assert.equal(entry.health.lastCommit, null);
  assert.equal(entry.health.helenite.current, null, 'no types to read the current version from');
  rmSync(join(root, 'catalog/plugins/demo/dist/main.js'));
  symlinkSync('/etc/hosts', join(root, 'catalog/plugins/demo/dist/main.js'));
  assert.ok((await check(root, ['demo'], { fetch, now })).index.entries[0].findings.some((f) => f.rule === 'not-a-file'));
});

test("a path entry's versions are the commits that changed its version, and its README is read", async (t) => {
  const folder = 'catalog/plugins/demo';
  const listed = { id: 'demo', path: `${folder}/dist`, files: ['manifest.json', 'main.js'] };
  const root = repository(t, [listed], { [`${folder}/dist/manifest.json`]: manifest('demo'), [`${folder}/dist/main.js`]: '' });
  const { fetch } = fakeFetch({});
  const git = (...args) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: root, stdio: 'ignore' });
  const commit = (title, file, text) => {
    writeFileSync(join(root, folder, file), text);
    git('add', '-A');
    git('commit', '-m', title);
  };
  const made = (version, more = {}) => JSON.stringify({ id: 'demo', version, ...more });
  const scan = async () => (await check(root, ['demo'], { fetch, now })).index.entries[0];
  git('init');
  commit('DEMO-1: demo plugin (#1)', 'manifest.json', made('0.1.0'));
  commit('DEMO-2: a description (#2)', 'manifest.json', made('0.1.0', { description: 'New' }));
  commit('A broken manifest', 'manifest.json', '{');
  commit('Mended', 'manifest.json', made('0.1.0'));
  commit('DEMO-3: say more (#3)', 'README.md', '# Demo\r\n\r\nHow.\r\n');
  commit('DEMO-4: pick a colour (DEMO-3) (#4)', 'manifest.json', made('0.2.0'));
  const entry = await scan();
  assert.deepEqual(entry.changelog.map(({ version, notes }) => [version, notes]), [['0.2.0', 'Pick a colour'], ['0.1.0', 'Demo plugin']]);
  assert.ok(entry.changelog.every((c) => !Number.isNaN(Date.parse(c.date))));
  assert.equal(entry.readme, '# Demo\n\nHow.');
  writeFileSync(join(root, folder, 'README.md'), 'A line.\n'.repeat(2000));
  const long = (await scan()).readme;
  assert.ok(long.length <= MAX_README && long.length > MAX_README - 10 && long.endsWith('A line.'));
  // A link could point anywhere.
  rmSync(join(root, folder, 'README.md'));
  symlinkSync('/etc/hosts', join(root, folder, 'README.md'));
  assert.equal((await scan()).readme, null);
});

test('a version says what its commit did, without ticket and pull request numbers', () => {
  assert.equal(noteOf("HELENITEEX-159: comment on lines (#326)"), 'Comment on lines');
  assert.equal(noteOf('github plugin: read pull requests (HELENITEEX-27) (#187)'), 'github plugin: read pull requests');
  assert.equal(noteOf('Say (#1) twice'), 'Say (#1) twice');
});

test("a repo entry's README is the one of its release's tag; without one, or when GitHub does not answer, it is null", async (t) => {
  const root = repository(t, [demo]);
  const tree = { tree: [{ path: 'src/README.md' }, { path: 'Readme.md' }] };
  const readme = async (routes) => {
    const { fetch, asked } = fakeFetch(routes);
    const result = await check(root, [], { fetch, now });
    assert.equal(result.failed, false, report(result));
    return { text: result.index.entries[0].readme, asked: asked.filter((a) => /readme/i.test(a.url)).length };
  };
  const named = { ...github, '/git/trees/v1.0.0?recursive=1': tree };
  assert.deepEqual(await readme({ ...named, '/contents/Readme.md?ref=v1.0.0': '# Demo\n\nHow.' }), { text: '# Demo\n\nHow.', asked: 1 });
  assert.deepEqual(await readme(github), { text: null, asked: 0 });
  for (const status of [404, 403, 502]) assert.equal((await readme({ ...named, '/contents/Readme.md?ref=v1.0.0': status })).text, null);
});

test('a path entry is released when its version last changed, not when its folder did', async (t) => {
  const listed = [
    { id: 'demo', path: 'catalog/plugins/demo/dist', files: ['manifest.json', 'main.js'] },
    { id: 'app', kind: 'app', path: 'templates/t/Apps/App', files: ['app.md'] },
    { id: 'bare', path: 'catalog/plugins/bare/dist', files: ['main.js'] },
  ];
  const app = (version, body) => `---\nid: app\nversion: ${version}\n---\n${body}\n`;
  const root = repository(t, listed, {
    'catalog/plugins/demo/manifest.json': manifest('demo'),
    'templates/t/Apps/App/app.md': app('1.0.0', 'One.'),
    'catalog/plugins/bare/src/main.ts': '1;',
  });
  const commit = (day) => {
    const env = { ...process.env, GIT_AUTHOR_DATE: `${day}T00:00:00Z`, GIT_COMMITTER_DATE: `${day}T00:00:00Z`, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' };
    const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: root, env, stdio: 'ignore' });
    git('add', '-A');
    git('commit', '-m', day);
  };
  execFileSync('git', ['init', '-q'], { cwd: root });
  commit('2026-01-01');
  writeFileSync(join(root, 'catalog/plugins/demo/manifest.json'), JSON.stringify({ id: 'demo', name: 'demo', version: '1.1.0' }));
  writeFileSync(join(root, 'templates/t/Apps/App/app.md'), app('1.1.0', 'One.'));
  commit('2026-02-01');
  // Later commits that leave the version alone, one of them on the manifest's version line.
  writeFileSync(join(root, 'catalog/plugins/demo/manifest.json'), JSON.stringify({ id: 'demo', name: 'Demo again', version: '1.1.0' }));
  writeFileSync(join(root, 'templates/t/Apps/App/app.md'), app('1.1.0', 'Two.'));
  writeFileSync(join(root, 'catalog/plugins/bare/src/main.ts'), '2;');
  commit('2026-03-01');
  const day = (id) => { const e = readLocal(root, listed.find((x) => x.id === id)); return [e.released.slice(0, 10), e.lastCommit.slice(0, 10)]; };
  assert.deepEqual(day('demo'), ['2026-02-01', '2026-03-01']);
  assert.deepEqual(day('app'), ['2026-02-01', '2026-03-01']);
  assert.deepEqual(day('bare'), ['2026-03-01', '2026-03-01'], 'no version anywhere: the last commit');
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
