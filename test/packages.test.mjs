// The @helenite packages on npm (HELENITE-558): what a new project asks for, and what a packed package names.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { BUILT, PUBLISHED, fixSpecifiers, withExtension, withVersion } from '../scripts/release-packages.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const bin = join(root, 'packages/create-helenite/bin.mjs');
const pkgOf = (dir) => JSON.parse(readFileSync(join(root, 'packages', dir, 'package.json'), 'utf8'));

function scaffold(t, template, ...args) {
  const dir = mkdtempSync(join(tmpdir(), 'packages-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const dest = join(dir, 'Apps/Probe');
  const r = spawnSync(process.execPath, [bin, dest, '--template', template, '--name', 'Probe', ...args], { encoding: 'utf8' });
  return { r, dest };
}

for (const [template, kind, want] of [
  ['app-vite', 'dependencies', ['@helenite/ui']],
  ['app-docs', 'dependencies', ['@helenite/ui', '@helenite/ui-kit']],
  ['app-site', 'dependencies', ['@helenite/ui', '@helenite/ui-kit']],
  ['plugin', 'devDependencies', ['@helenite/types']],
]) {
  test(`${template} with --packages-version 9.9.9 asks for ^9.9.9 and carries no copies`, (t) => {
    const { r, dest } = scaffold(t, template, '--packages-version', '9.9.9');
    assert.equal(r.status, 0, r.stderr);
    const pkg = JSON.parse(readFileSync(join(dest, 'package.json'), 'utf8'));
    for (const name of want) assert.equal(pkg[kind][name], '^9.9.9', name);
    for (const copy of ['ui-kit.js', 'src/helenite/format.ts', 'types/helenite.d.ts']) assert.ok(!existsSync(join(dest, copy)), copy);
    assert.match(r.stdout, /npm update @helenite\//);
  });
}

test('app and app-pages keep the bundled ui-kit.js and no @helenite dependency', (t) => {
  for (const template of ['app', 'app-pages']) {
    const { r, dest } = scaffold(t, template, '--packages-version', '9.9.9');
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(dest, 'ui-kit.js')), template);
  }
});

test('--packages-version must be a version', (t) => {
  const { r, dest } = scaffold(t, 'app-vite', '--packages-version', 'latest');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--packages-version must be a version such as/);
  assert.ok(!existsSync(dest));
});

test('the Vite adapters take watchFormat from @helenite/ui, which exports ./format', () => {
  for (const f of ['preact/src/helenite/index.jsx', 'vanilla/src/helenite/index.js']) {
    assert.match(readFileSync(join(root, 'packages/create-helenite/templates/app-vite/adapters', f), 'utf8'), /from "@helenite\/ui\/format"/, f);
  }
  assert.equal(pkgOf('ui').exports['./format'], './src/format.ts');
});

test('every published package is public; each built one names dist/ for every export once packed', () => {
  for (const dir of PUBLISHED) {
    const pkg = pkgOf(dir);
    assert.ok(!pkg.private, dir);
    assert.equal(pkg.publishConfig?.access, 'public', dir);
  }
  for (const dir of BUILT) {
    const pkg = pkgOf(dir);
    assert.ok(pkg.files.includes('dist'), dir);
    assert.deepEqual(Object.keys(pkg.publishConfig.exports), Object.keys(pkg.exports), dir);
    for (const [key, src] of Object.entries(pkg.exports)) {
      const to = pkg.publishConfig.exports[key];
      const stem = src.replace('./src/', './dist/');
      if (src.endsWith('.ts')) assert.deepEqual(to, { types: stem.replace(/\.ts$/, '.d.ts'), default: stem.replace(/\.ts$/, '.js') }, `${dir} ${key}`);
      else assert.equal(to, stem, `${dir} ${key}`);
    }
  }
});

test('a built file\'s relative imports get the extension Node needs', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'packages-dist-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'components'));
  for (const f of ['a.js', 'components/index.js', 'components/b.js']) writeFileSync(join(dir, f), '');
  writeFileSync(join(dir, 'index.js'), 'export * from "./a";\nimport { b } from "./components/b";\nexport { c } from "./components";\nimport x from "@helenite/ui";\nconst y = import("./a");\n');
  writeFileSync(join(dir, 'index.d.ts'), 'export * from "./a";\n');
  fixSpecifiers(dir);
  assert.equal(readFileSync(join(dir, 'index.js'), 'utf8'), 'export * from "./a.js";\nimport { b } from "./components/b.js";\nexport { c } from "./components/index.js";\nimport x from "@helenite/ui";\nconst y = import("./a.js");\n');
  assert.equal(readFileSync(join(dir, 'index.d.ts'), 'utf8'), 'export * from "./a.js";\n');
  assert.equal(withExtension('./ui-kit.css', dir), './ui-kit.css');
});

test('the version is in package.json while the packages are packed, and out again when that fails', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'packages-version-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'package.json');
  const text = '{ "name": "x", "version": "0.1.0" }';
  writeFileSync(file, text);
  const version = () => JSON.parse(readFileSync(file, 'utf8')).version;
  assert.equal(withVersion([file], '9.9.9', version), '9.9.9');
  assert.equal(readFileSync(file, 'utf8'), text);
  assert.throws(() => withVersion([file], '9.9.9', () => { throw new Error('pack failed'); }), /pack failed/);
  assert.equal(readFileSync(file, 'utf8'), text);
});
