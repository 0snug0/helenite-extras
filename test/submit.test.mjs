// create-helenite --submit: what it prints for a good folder, a failing one and a listed entry, and the pull request
// it opens with `gh`, with GitHub, the Hub and gh stood in for (test/fake-gh.mjs), from the checkout and from a packed
// copy. No test reaches GitHub: every run names its gh, the stand-in or none.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { submit } from '../packages/create-helenite/submit.mjs';
import { fakeGh } from './fake-gh.mjs';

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

/** `io` is submit's own: `gh` (none unless given), `yes` and `ask`. */
async function run(path, given = {}, options = {}, io = {}) {
  const lines = [];
  const code = await submit(path, given, { fetch: fetcher(options), log: (l) => lines.push(l), token: null, gh: null, wait: 0, ...io });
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

const step = (call) => call.slice(0, call[1] === '-X' ? 3 : 2).join(' ');
const sent = (call) => JSON.parse(Buffer.from(call.find((a) => a.startsWith('content=')).slice(8), 'base64').toString('utf8'));

test('with gh and a yes, it forks, branches, writes the entry file and opens the pull request', async (t) => {
  const { path } = project(t, PLUGIN);
  const gh = fakeGh(t);
  const asked = [];
  const { code, out } = await run(path, GIVEN, {}, { gh: gh.path, ask: async (q) => asked.push(q) > 0 });
  assert.equal(code, 0, out);
  assert.match(asked[0], /Open the pull request on 0snug0\/helenite-extras with gh.*\[y\/N\] $/);
  assert.match(out, /The pull request is open:\nhttps:\/\/github\.com\/0snug0\/helenite-extras\/pull\/1$/);
  assert.doesNotMatch(out, /new\/main|edit\/main/);
  const calls = gh.calls();
  assert.deepEqual(calls.map(step), ['api user', 'repo fork', 'api repos/0snug0/helenite-extras/git/ref/heads/main', 'api repos/sam/helenite-extras/git/refs', 'api repos/sam/helenite-extras/contents/registry/demo.json?ref=registry-demo', 'api -X PUT', 'pr create']);
  assert.deepEqual(calls[1], ['repo', 'fork', '0snug0/helenite-extras', '--clone=false']);
  assert.deepEqual(calls[3].slice(2), ['-f', 'ref=refs/heads/registry-demo', '-f', 'sha=abc123']);
  assert.deepEqual(sent(calls[5]), { id: 'demo', name: 'Demo', kind: 'plugin', description: 'D', author: 'sam', categories: ['Writing'], repo: 'sam/demo' });
  assert.ok(!calls[5].some((a) => a.startsWith('sha=')), 'a new file names no earlier one');
  assert.deepEqual(calls[6].slice(2, 10), ['--repo', '0snug0/helenite-extras', '--base', 'main', '--head', 'sam:registry-demo', '--title', 'Add Demo (demo) in the registry']);
});

test('a no, or no terminal to ask at, opens nothing and prints the link as before', async (t) => {
  const { path } = project(t, PLUGIN);
  const gh = fakeGh(t);
  const declined = await run(path, GIVEN, {}, { gh: gh.path, ask: async () => false });
  assert.equal(declined.code, 0);
  assert.match(declined.out, /new\/main\?filename=registry\/demo\.json/);
  // The question's own default: this test has no terminal, so it is not asked and the answer is no.
  const unasked = await run(path, GIVEN, {}, { gh: gh.path });
  assert.match(unasked.out, /new\/main\?filename=registry\/demo\.json/);
  assert.deepEqual(gh.calls(), []);
});

test('--yes skips the question; a failed check or being offline never reaches gh', async (t) => {
  const { path } = project(t, PLUGIN);
  const gh = fakeGh(t);
  const never = async () => assert.fail('asked');
  assert.equal((await run(path, GIVEN, {}, { gh: gh.path, yes: true, ask: never })).code, 0);
  assert.equal(gh.calls().length, 7);
  const other = fakeGh(t);
  const bad = project(t, { ...PLUGIN, 'main.js': "const k = 'AKIAABCDEFGHIJKLMNOP';" });
  assert.equal((await run(bad.path, GIVEN, {}, { gh: other.path, yes: true })).code, 1);
  const offline = await run(path, GIVEN, { offline: true }, { gh: other.path, yes: true });
  assert.match(offline.out, /new\/main/);
  assert.deepEqual(other.calls(), []);
});

test('a listed entry replaces its file on a branch that is moved, and an open pull request is named', async (t) => {
  const { path } = project(t, PLUGIN);
  const listed = { id: 'demo', name: 'Demo', kind: 'plugin', description: 'D', author: 'Sam', repo: 'sam/demo', categories: ['Writing'] };
  const gh = fakeGh(t, { branch: true, listed: true, open: true });
  const { code, out } = await run(path, { author: 'Sam B' }, { listed }, { gh: gh.path, yes: true });
  assert.equal(code, 0, out);
  assert.match(out, /The pull request is open:\nhttps:\/\/github\.com\/0snug0\/helenite-extras\/pull\/7$/);
  const calls = gh.calls();
  assert.deepEqual(calls.map(step), ['api user', 'repo fork', 'api repos/0snug0/helenite-extras/git/ref/heads/main', 'api repos/sam/helenite-extras/git/refs', 'api -X PATCH', 'api repos/sam/helenite-extras/contents/registry/demo.json?ref=registry-demo', 'api -X PUT', 'pr create']);
  assert.deepEqual(calls[4].slice(3), ['repos/sam/helenite-extras/git/refs/heads/registry-demo', '-f', 'sha=abc123', '-F', 'force=true']);
  assert.ok(calls[6].includes('sha=filesha'), 'the listed file is replaced, not added beside');
  assert.equal(sent(calls[6]).author, 'Sam B');
  assert.ok(calls[7].includes('Update Demo (demo) in the registry'));
});

test('the registry\'s own maintainer branches the repository itself, with no fork', async (t) => {
  const { path } = project(t, PLUGIN);
  const gh = fakeGh(t, { login: '0snug0' });
  assert.equal((await run(path, GIVEN, {}, { gh: gh.path, yes: true })).code, 0);
  const calls = gh.calls();
  assert.ok(!calls.some((c) => c[0] === 'repo'));
  assert.equal(calls[2][1], 'repos/0snug0/helenite-extras/git/refs');
  assert.equal(calls.at(-1)[calls.at(-1).indexOf('--head') + 1], 'registry-demo');
});

test('when gh refuses, it says why, prints the link and exits 1', async (t) => {
  const { path } = project(t, PLUGIN);
  const signedOut = fakeGh(t, { fail: 'user' });
  const first = await run(path, GIVEN, {}, { gh: signedOut.path, yes: true });
  assert.equal(first.code, 1);
  assert.match(first.out, /gh could not open the pull request: HTTP 403: user was refused/);
  assert.match(first.out, /new\/main\?filename=registry\/demo\.json/);
  assert.equal(signedOut.calls().length, 1, 'nothing is tried after the first refusal');
  // A fork that is not ready is waited for, a few times.
  const slow = fakeGh(t, { fail: 'git/refs' });
  const second = await run(path, GIVEN, {}, { gh: slow.path, yes: true });
  assert.equal(second.code, 1);
  assert.equal(slow.calls().filter((c) => c[1].endsWith('git/refs')).length, 6);
  assert.ok(!slow.calls().some((c) => c[0] === 'pr'));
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
  // --yes is the submit command's own flag: it gets as far as the folder.
  const yes = spawnSync(process.execPath, [bin, '--submit', path, '--yes'], { encoding: 'utf8' });
  assert.match(yes.stderr, /has nothing to list/);
  assert.match(spawnSync(process.execPath, [bin, '--help'], { encoding: 'utf8' }).stdout, /--submit <dir>.*\[--yes\]/);
});

test('a packed copy, away from this checkout, checks the same', { skip: !existsSync(join(root, 'node_modules')) && 'run pnpm install' }, async (t) => {
  execFileSync(process.execPath, [join(tool, 'vendor.mjs')], { stdio: 'pipe' });
  const away = mkdtempSync(join(tmpdir(), 'submit-pack-'));
  t.after(() => rmSync(away, { recursive: true, force: true }));
  for (const f of ['submit.mjs', 'vendor']) cpSync(join(tool, f), join(away, 'create-helenite', f), { recursive: true });
  const packed = await import(pathToFileURL(join(away, 'create-helenite/submit.mjs')).href);
  const { path } = project(t, PLUGIN);
  const lines = [];
  assert.equal(await packed.submit(path, GIVEN, { fetch: fetcher(), log: (l) => lines.push(l), token: null, gh: null }), 0, lines.join('\n'));
  assert.equal(valueOf(lines.join('\n')).repo, 'sam/demo');
});
