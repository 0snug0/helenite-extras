// The Starlight comparison build (HELENITEEX-54): its converter, without Astro. The build itself is run by hand with
// `pnpm --filter @helenite/docs-starlight compare:build`, never by `pnpm build` or `pnpm test`.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { COMPONENTS, IMPORT_LINE, accentCss, convertPage, pageIds, sidebarOf, slugOf } from '../packages/docs-starlight/scripts/lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = join(root, 'docs/site');
const pkg = join(root, 'packages/docs-starlight');
const docs = JSON.parse(readFileSync(join(site, 'docs.json'), 'utf8'));

const slugsIn = (items) => items.flatMap((i) => (i.items ? slugsIn(i.items) : [i.slug]));

test('the sidebar holds every page in docs.json once, with each tab as a top-level group', () => {
  const ids = pageIds(docs);
  assert.ok(ids.length > 0);
  for (const id of ids) assert.ok(existsSync(join(site, `${id}.mdx`)), id);
  const sidebar = sidebarOf(docs);
  assert.deepEqual(sidebar.map((g) => g.label), docs.navigation.tabs.map((t) => t.tab));
  assert.deepEqual(sidebar.map((g) => g.collapsed), sidebar.map((_, i) => i > 0));
  assert.deepEqual(slugsIn(sidebar), ids.map(slugOf));
  assert.equal(new Set(ids).size, ids.length);
});

test('nested groups stay nested, and navigation without tabs is a list of groups', () => {
  const nested = sidebarOf({ navigation: { groups: [{ group: 'A', pages: ['a/index', { group: 'B', pages: ['a/b'] }] }] } });
  assert.deepEqual(nested, [{ label: 'A', items: [{ slug: 'a' }, { label: 'B', items: [{ slug: 'a/b' }] }] }]);
  assert.equal(slugOf('index'), '');
  assert.equal(slugOf('write/index'), 'write');
  assert.equal(slugOf('write/indexing'), 'write/indexing');
});

test('every component the pages use has a wrapper, and every wrapper is in the import line', () => {
  const used = new Set();
  for (const id of pageIds(docs)) {
    const body = convertPage(readFileSync(join(site, `${id}.mdx`), 'utf8')).replace(/^(\s*)(`{3,})[\s\S]*?^\1\2\s*$/gm, '').replace(/`[^`\n]*`/g, '');
    for (const m of body.matchAll(/<([A-Z][A-Za-z]*)[\s>/]/g)) used.add(m[1]);
  }
  for (const name of used) assert.ok(COMPONENTS.includes(name), `<${name}> has no Starlight wrapper`);
  const files = readdirSync(join(pkg, 'src/components')).filter((f) => f.endsWith('.astro')).map((f) => f.replace('.astro', '')).sort();
  assert.deepEqual(files, [...COMPONENTS].sort());
  const index = readFileSync(join(pkg, 'src/components/index.ts'), 'utf8');
  for (const name of COMPONENTS) assert.match(index, new RegExp(`default as ${name} \\}`), name);
});

test('a page keeps its words: the import goes under the frontmatter, index links and code titles are fixed', () => {
  const page = ['---', 'title: T', '---', '', 'See [Agents](/agents/index) and [x](/a/index#h).', '<Card title="B" href="/build/index">b</Card>', '', '```yaml app.md', 'a: [x](/a/index)', '```', '', '````md', '```helenite-app my-app', '```', '````', '', '```js {1}', '```'].join('\n');
  const out = convertPage(page).split('\n');
  assert.deepEqual(out.slice(0, 5), ['---', 'title: T', '---', '', IMPORT_LINE]);
  assert.ok(out.includes('See [Agents](/agents/) and [x](/a/#h).'));
  assert.ok(out.includes('<Card title="B" href="/build/">b</Card>'));
  assert.ok(out.includes('```yaml title="app.md"'));
  assert.ok(out.includes('a: [x](/a/index)'), 'a code block body is not rewritten');
  assert.ok(out.includes('```helenite-app my-app'), 'a block nested in a longer fence is not rewritten');
  assert.ok(out.includes('```js {1}'));
  assert.equal(convertPage('# No frontmatter').split('\n')[0], IMPORT_LINE);
});

test('the accent colours come from the one primary colour', () => {
  assert.match(accentCss('#123456'), /--sl-color-accent: #123456;/);
  assert.equal(accentCss(undefined), '');
});

test('the package stays out of the root build and test, and its output is ignored', () => {
  const scripts = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')).scripts;
  for (const name of ['build', 'test', 'typecheck', 'prepare']) assert.equal(scripts[name], undefined, name);
  assert.ok(scripts.compare && scripts['compare:build']);
  const ignore = readFileSync(join(pkg, '.gitignore'), 'utf8');
  for (const dir of ['/src/content/docs/', '/src/generated/', '/public/', '/dist/', '/.astro/']) assert.ok(ignore.includes(dir), dir);
});
