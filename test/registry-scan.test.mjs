// The registry's checks, one rule at a time, on made-up items. No network: see registry-build.test.mjs for the readers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_FILE_BYTES, heleniteSignal, inRange, lockedPackages, rangeOf, scanItem } from '../packages/registry/src/index.js';
import { detectCode, isMinified } from '../packages/registry/src/detect.js';
import { findSecrets } from '../packages/registry/src/secrets.js';

const now = new Date('2026-12-12T00:00:00Z');
const file = (name, text, size = text?.length ?? 0) => ({ name, text, size, sha256: 'a'.repeat(64) });
const manifest = (extra = {}) => file('manifest.json', JSON.stringify({ id: 'demo', name: 'Demo', version: '1.0.0', minAppVersion: '1.4.0', ...extra }));
const entry = (extra = {}) => ({ id: 'demo', name: 'Demo', kind: 'plugin', description: 'D', author: 'A', repo: 'a/demo', ...extra });
const appMd = (extra = '') => file('app.md', `---\nhelenite-app: 1\nid: demo\nname: Demo\nversion: 1.0.0\nviews:\n  - { id: main, entry: view.js }\n${extra}---\n# Demo\n`);

/** Scans a clean plugin changed by `over`. */
function scan({ entry: e = entry(), files = [manifest({ permissions: [] }), file('main.js', 'module.exports = {};')], item = {}, maintainer = { verified: {}, allowShadow: [] }, community = [] } = {}) {
  return scanItem({ entry: e, item: { files, license: 'MIT', released: '2026-12-01T00:00:00Z', ...item }, maintainer, communityIds: new Set(community), now });
}
const rules = (result, level) => result.findings.filter((f) => f.level === level).map((f) => f.rule);
const caps = (result) => result.capabilities.map((c) => `${c.source}:${c.id}${c.detail ? `=${c.detail}` : ''}`);
const plugin = (code, permissions) => scan({ files: [manifest(permissions && { permissions }), file('main.js', code)] });

test('a clean plugin passes, and its entry carries what was read', () => {
  const result = scan();
  assert.deepEqual(result.findings, []);
  assert.equal(result.version, '1.0.0');
  assert.equal(result.minHelenite, '1.4.0');
  assert.equal(result.badge, 'community');
  assert.equal(result.health.dependencies, null);
  assert.deepEqual(Object.keys(result.files), ['manifest.json', 'main.js']);
});

test('the helenite range: the three forms the app reads, against the current version', () => {
  assert.equal(inRange('0.1.0', '0.1.0'), true);
  assert.equal(inRange('0.1.1', '0.1.0'), false);
  assert.equal(inRange('2.0.0', '>=0.9.0'), true);
  assert.equal(inRange('0.8.9', '>=0.9.0'), false);
  assert.equal(inRange('1.9.3', '^1.2.0'), true);
  assert.equal(inRange('2.0.0', '^1.2.0'), false);
  assert.equal(inRange('0.1.9', '^0.1.0'), true);
  assert.equal(inRange('0.2.0', '^0.1.0'), false, 'for 0.y.z the minor must match');
  for (const unreadable of ['~1.2.0', '1.x', '*', '>=1', '', null]) assert.equal(inRange('1.0.0', unreadable), null, String(unreadable));
  assert.equal(inRange(null, '^1.0.0'), null);
  assert.equal(rangeOf({ helenite: ' ^0.1.0 ' }), '^0.1.0');
  assert.equal(rangeOf({ helenite: { version: '>=0.1.0', settings: {} } }), '>=0.1.0');
  assert.equal(rangeOf({ helenite: { settings: {} } }), null);
  assert.equal(rangeOf({}), null);
  assert.deepEqual(heleniteSignal(null, '0.1.0'), { range: null, current: '0.1.0', supported: true });
  assert.deepEqual(heleniteSignal('~1', '0.1.0'), { range: '~1', current: '0.1.0', supported: null });
  assert.deepEqual(heleniteSignal('^0.1.0', undefined), { range: '^0.1.0', current: null, supported: null });
});

test('signals are worked out by the scan: unknown ones are null, and a path entry is built from source', () => {
  const blank = scan().health;
  assert.deepEqual([blank.openIssues, blank.lastCommit, blank.builtFromSource], [null, null, null]);
  assert.deepEqual(blank.helenite, { range: null, current: null, supported: null });
  const ranged = scanItem({ entry: entry(), item: { files: [manifest({ permissions: [], helenite: '^0.1.0' }), file('main.js', '1;')], license: 'MIT', openIssues: 3, lastCommit: '2026-12-10T00:00:00Z' }, maintainer: { verified: {}, allowShadow: [] }, communityIds: new Set(), now, heleniteVersion: '0.1.4' }).health;
  assert.deepEqual(ranged.helenite, { range: '^0.1.0', current: '0.1.4', supported: true });
  assert.deepEqual([ranged.openIssues, ranged.lastCommit], [3, '2026-12-10T00:00:00Z']);
  assert.equal(scan({ item: { openIssues: -1 } }).health.openIssues, null);
  const { repo, ...rest } = entry();
  const local = { ...rest, path: 'catalog/plugins/demo/dist', files: ['manifest.json', 'main.js'] };
  assert.equal(scan({ entry: local }).health.builtFromSource, true);
  assert.equal(scan({ entry: local, item: { files: [], unreadable: true } }).health.builtFromSource, null);
});

test('badges: official for a path entry, verified only for the reviewed version', () => {
  const { repo, ...rest } = entry();
  assert.equal(scan({ entry: { ...rest, path: 'catalog/plugins/demo/dist', files: ['manifest.json', 'main.js'] } }).badge, 'official');
  assert.equal(scan({ maintainer: { verified: { demo: '1.0.0' }, allowShadow: [] } }).badge, 'verified');
  assert.equal(scan({ maintainer: { verified: { demo: '0.9.0' }, allowShadow: [] } }).badge, 'community');
});

test('fail: a bad entry, a bad manifest, an id mismatch', () => {
  assert.deepEqual(rules(scan({ entry: entry({ extra: 1 }) }), 'fail'), ['bad-entry']);
  const main = file('main.js', '');
  assert.deepEqual(rules(scan({ files: [file('manifest.json', '{'), main] }), 'fail'), ['bad-manifest']);
  assert.deepEqual(rules(scan({ files: [file('manifest.json', '{"id":"demo"}'), main] }), 'fail'), ['bad-manifest']);
  assert.deepEqual(rules(scan({ files: [manifest({ permissions: ['everything'] }), main] }), 'fail'), ['bad-manifest']);
  assert.deepEqual(rules(scan({ files: [manifest({ id: 'other', permissions: [] }), main] }), 'fail'), ['id-mismatch']);
  assert.deepEqual(rules(scan({ entry: entry({ kind: 'app' }), files: [file('app.md', '# no frontmatter')] }), 'fail'), ['bad-manifest']);
});

test('fail: missing files, per kind and per the files a path entry or a view names', () => {
  assert.deepEqual(rules(scan({ files: [manifest({ permissions: [] })] }), 'fail'), ['missing-file']);
  assert.deepEqual(rules(scan({ entry: entry({ kind: 'theme' }), files: [manifest()] }), 'fail'), ['missing-file']);
  assert.deepEqual(rules(scan({ entry: entry({ kind: 'app' }), files: [appMd()] }), 'fail'), ['missing-file']);
  const { repo, ...rest } = entry();
  const listed = { ...rest, path: 'catalog/plugins/demo/dist', files: ['manifest.json', 'main.js', 'styles.css'] };
  assert.deepEqual(scan({ entry: listed }).findings.map((f) => f.file), ['styles.css']);
});

test('fail: a file over 25 MB', () => {
  const big = { name: 'big.bin', text: null, size: MAX_FILE_BYTES + 1 };
  const result = scan({ files: [manifest({ permissions: [] }), file('main.js', ''), big] });
  assert.deepEqual(rules(result, 'fail'), ['file-too-big']);
  assert.deepEqual(rules(result, 'warn'), ['large']);
});

test('fail: a hard-coded secret, which the report does not repeat', () => {
  const secrets = [
    'AKIA' + 'ABCDEFGHIJKLMNOP',
    'ghp_' + 'a1'.repeat(18),
    'xoxb-' + '123456-654321-' + 'abcdefghij',
    'sk-ant-' + 'a'.repeat(48),
    'sk-proj-' + 'b'.repeat(48),
    'sk_live_' + 'c'.repeat(24),
    'AIza' + 'd'.repeat(35),
    '-----BEGIN ' + 'PRIVATE KEY-----\n' + 'MII'.repeat(30),
  ];
  for (const secret of secrets) assert.equal(findSecrets(`const k = "${secret}";`).length, 1, secret.slice(0, 8));
  assert.deepEqual(findSecrets('const k = "{{secret:API_KEY}}"; // sk-short, AKIA, -----BEGIN PRIVATE KEY-----'), []);
  const result = plugin(`const k = "${secrets[1]}";`, []);
  assert.deepEqual(rules(result, 'fail'), ['secret']);
  assert.ok(!JSON.stringify(result).includes(secrets[1]));
});

test('fail: a reserved id, and an Obsidian community id without allowShadow', () => {
  const core = scan({ entry: entry({ id: 'core-x' }), files: [manifest({ id: 'core-x', permissions: [] }), file('main.js', '')] });
  assert.deepEqual(rules(core, 'fail'), ['reserved-id']);
  assert.deepEqual(rules(scan({ community: ['demo'] }), 'fail'), ['shadows-community']);
  assert.deepEqual(rules(scan({ community: ['demo'], maintainer: { verified: {}, allowShadow: ['demo'] } }), 'fail'), []);
});

test('warn: a plugin without permissions has full access, and what it uses is listed as detected', () => {
  const result = plugin("require('child_process'); fetch(url);");
  assert.deepEqual(rules(result, 'warn'), ['no-permissions']);
  assert.deepEqual(caps(result), ['declared:full-access=No declared permissions', 'detected:network', 'detected:shell']);
});

test('warn: use a plugin did not declare', () => {
  const code = "const cp = require('node:child_process'); const fs = require('fs'); fetch(u); eval(x); app.vault.read(f);";
  const result = plugin(code, []);
  assert.deepEqual(rules(result, 'warn'), Array(5).fill('undeclared-use'));
  assert.deepEqual(caps(result), ['detected:network', 'detected:shell', 'detected:files', 'detected:eval', 'detected:vault']);
  const declared = plugin("fetch(u); require('child_process'); app.vault.read(f);", ['net:api.example.com', 'shell', 'fs:vault', 'agent:tools']);
  assert.deepEqual(declared.findings, []);
  assert.deepEqual(caps(declared), ['declared:network=api.example.com', 'declared:vault', 'declared:shell', 'declared:agent']);
});

test('detection reads calls and imports, not names that only look like them', () => {
  const found = (code) => [...detectCode(code)].sort();
  assert.deepEqual(found("import { spawn } from 'child_process'; import 'node:https'; new WebSocket(u); new window.Function('return 1');"), ['eval', 'network', 'shell']);
  assert.deepEqual(found('await api.net.fetch(u); requestUrl({ url });'), ['network']);
  assert.deepEqual(found("// fetch(x)\nconst s = 'eval(y) child_process'; obj.fetch(); re.exec(a); class A { fetch() {} } function eval_() {}"), []);
  assert.deepEqual(found('load(key: string, fetch: () => Promise<T>): Promise<T> { return fetch().then(x); }'), []);
  assert.deepEqual(found('function f(fetch) { fetch(); }\nfetch(u);'), ['network']);
  assert.deepEqual(found('api.files.pickFolder(); this.app.vault.adapter.write(p, t);'), ['folders', 'vault']);
});

test("an app's capabilities come from app.md, and what else its code uses is detected", () => {
  const front = `net: ["https://api.example.com"]
secrets:
  - { name: KEY, hosts: ["http://localhost:1"] }
vault:
  read: ["Notes/**"]
connectors: [google-calendar]
permissions: [eval, clipboard]
`;
  const result = scan({ entry: entry({ kind: 'app' }), files: [appMd(front), file('view.js', 'api.net.fetch(u); eval(x); api.vault.read(p); api.files.list(d);')] });
  assert.deepEqual(rules(result, 'fail'), []);
  assert.deepEqual(rules(result, 'warn'), ['undeclared-use']);
  assert.deepEqual(caps(result), [
    'declared:network=http://localhost:1, https://api.example.com',
    'declared:secrets=KEY',
    'declared:vault=read: Notes/**',
    'declared:connectors=google-calendar',
    'declared:clipboard',
    'declared:eval',
    'detected:folders',
  ]);
});

test("a theme's remote url() and @import are its network use", () => {
  const css = "@import 'https://fonts.example.com/a.css';\n/* url(https://commented.example.com) */\n.a { background: url(//img.example.com/x.png), url(data:x), url(local.png); }";
  const result = scan({ entry: entry({ kind: 'theme' }), files: [manifest(), file('theme.css', css)] });
  assert.deepEqual(result.findings, []);
  assert.deepEqual(caps(result), ['declared:network=fonts.example.com, img.example.com']);
});

test('warn: vulnerable dependency, no license, no release in a year, over 2 MB', () => {
  assert.deepEqual(rules(scan({ item: { dependencies: { total: 2, vulnerable: ['bad@1.0.0'] } } }), 'warn'), ['vulnerable-dependency']);
  assert.deepEqual(rules(scan({ item: { license: null } }), 'warn'), ['no-license']);
  assert.deepEqual(rules(scan({ item: { released: '2025-12-01T00:00:00Z' } }), 'warn'), ['stale']);
  assert.deepEqual(rules(scan({ files: [manifest({ permissions: [] }), file('main.js', '', 3 * 1024 * 1024)] }), 'warn'), ['large']);
});

test('warn: minified code only when there is no source to read', () => {
  const minified = `var a=1;${'a+=1;'.repeat(1000)}\n`;
  assert.ok(isMinified(minified));
  assert.ok(!isMinified('const a = 1;\n'.repeat(1000)));
  assert.ok(!isMinified(`a();\n//# sourceMappingURL=data:application/json;base64,${'x'.repeat(9000)}`));
  const files = [manifest({ permissions: [] }), file('main.js', minified)];
  assert.deepEqual(rules(scan({ files }), 'warn'), ['minified']);
  assert.deepEqual(rules(scan({ files, item: { hasSource: true } }), 'warn'), []);
});

test('an item that could not be read reports only why', () => {
  const problem = { level: 'fail', rule: 'no-release', message: 'The repository has no release.', file: null };
  assert.deepEqual(scan({ files: [], item: { unreadable: true, license: null, problems: [problem] } }).findings, [problem]);
});

test('lockfiles give their production packages', () => {
  const names = (list) => list.map((p) => `${p.name}@${p.version}`).sort();
  const npm = { packages: { '': {}, 'node_modules/a': { version: '1.0.0' }, 'node_modules/a/node_modules/@s/b': { version: '2.0.0' }, 'node_modules/d': { version: '3.0.0', dev: true } } };
  assert.deepEqual(names(lockedPackages('package-lock.json', JSON.stringify(npm))), ['@s/b@2.0.0', 'a@1.0.0']);
  const pnpm = `lockfileVersion: '9.0'
importers:
  app:
    dependencies:
      a: { specifier: ^1, version: 1.0.0(x@1.0.0) }
      lib: { specifier: workspace:*, version: link:../lib }
      alias: { specifier: npm:real@2, version: real@2.0.0 }
    devDependencies:
      d: { specifier: ^1, version: 1.0.0 }
  lib:
    dependencies:
      c: { specifier: ^1, version: 1.2.0 }
  other:
    dependencies:
      z: { specifier: ^1, version: 9.0.0 }
snapshots:
  a@1.0.0(x@1.0.0):
    dependencies:
      b: 1.1.0
  b@1.1.0: {}
`;
  assert.deepEqual(names(lockedPackages('pnpm-lock.yaml', pnpm, 'app')), ['a@1.0.0', 'b@1.1.0', 'c@1.2.0', 'real@2.0.0']);
  assert.throws(() => lockedPackages('pnpm-lock.yaml', pnpm, 'nope'), /no importer/);
  const yarn = '# yarn\n"@s/a@^1.0.0", "@s/a@^1.1.0":\n  version "1.1.0"\n\nb@npm:^2:\n  version: 2.0.0\n';
  assert.deepEqual(names(lockedPackages('yarn.lock', yarn)), ['@s/a@1.1.0', 'b@2.0.0']);
});

test('a source map comment cannot hide the code after it', () => {
  const code = '/*# sourceMappingURL=data:,x*/ require("child_process"); const k = "' + 'AKIA' + 'ABCDEFGHIJKLMNOP";';
  const result = plugin(code, []);
  assert.deepEqual(rules(result, 'fail'), ['secret']);
  assert.deepEqual(caps(result), ['detected:shell']);
});

test('an app cannot give itself full access to silence the warnings', () => {
  const result = scan({ entry: entry({ kind: 'app' }), files: [appMd('permissions: [full-access]\n'), file('view.js', 'eval(x);')] });
  assert.deepEqual(rules(result, 'fail'), ['bad-manifest']);
  assert.deepEqual(rules(result, 'warn'), ['undeclared-use']);
});

test('a repo name cannot climb the API path', () => {
  for (const repo of ['a/..', '../b', './b', 'a/.']) assert.deepEqual(rules(scan({ entry: entry({ repo }) }), 'fail'), ['bad-entry'], repo);
});

test('hostile input is read in linear time', () => {
  const n = 40_000;
  const started = performance.now();
  for (const code of ['fetch('.repeat(n), 'function f(fetch){'.repeat(n), '(fetch):'.repeat(n), '=/['.repeat(n), '\n'.repeat(n * 10)]) plugin(code, []);
  for (const css of ['url(' + ' '.repeat(n * 10), '/*'.repeat(n * 5)]) scan({ entry: entry({ kind: 'theme' }), files: [manifest(), file('theme.css', css)] });
  assert.ok(performance.now() - started < 20_000, `${Math.round(performance.now() - started)} ms`);
});
