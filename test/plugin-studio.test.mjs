// Plugin Studio (Apps/Plugin Studio): its generated files are fresh, and every link it draws goes somewhere real.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP, DS_SECTIONS, PARTS, blocksOf, forApp, linksIn, outputs } from '../scripts/plugin-studio-docs.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const docs = await import(pathToFileURL(join(APP, 'docs.js')).href);
const { resolveDocLink } = await import(pathToFileURL(join(APP, 'links.js')).href);

test('docs.js and ui-kit.js are what the generator makes from the docs and packages/ui-kit', async () => {
  for (const [name, text] of Object.entries(await outputs())) {
    assert.ok(readFileSync(join(APP, name), 'utf8') === text, `Apps/Plugin Studio/${name} is stale: run node scripts/plugin-studio-docs.mjs`);
  }
});

test('every guide is a file under docs/, with sections; every docs/dev page is a guide', () => {
  for (const g of docs.GUIDES) {
    assert.ok(existsSync(join(root, g.file)), g.file);
    assert.ok(g.sections.length > 0, g.id);
  }
  const files = new Set(docs.GUIDES.map((g) => g.file));
  for (const f of readdirSync(join(root, 'docs/dev'))) if (f.endsWith('.md') && f !== 'README.md') assert.ok(files.has(`docs/dev/${f}`), `docs/dev/${f} is not a guide`);
});

test('every part maps to a Design System section, and every link names one', () => {
  for (const [part, id] of Object.entries(PARTS)) assert.ok(Object.hasOwn(DS_SECTIONS, id), `${part} -> ${id}`);
  const all = [...docs.GUIDES.flatMap((g) => g.sections.flatMap((s) => s.links)), ...docs.EXAMPLES.flatMap((e) => e.links)];
  for (const l of all) {
    if (l.kind === 'tokens') continue;
    assert.equal(l.kind, 'section');
    assert.ok(Object.hasOwn(DS_SECTIONS, l.id), l.id);
  }
});

test('the Design System app, where this repository has it, has every section linked to', { skip: !existsSync(join(root, 'Apps/Design System/sections.js')) }, async () => {
  const { SECTIONS } = await import(pathToFileURL(join(root, 'Apps/Design System/sections.js')).href);
  const ids = new Set(SECTIONS.map((s) => s.id));
  for (const id of Object.keys(DS_SECTIONS)) assert.ok(ids.has(id), id);
});

test('every docs part the vault-app kit draws has a Design System section', () => {
  // The parts README names under "### ui.<name>" are each linked from their section.
  const md = readFileSync(join(root, 'docs/design-system/README.md'), 'utf8');
  for (const m of md.matchAll(/^### ui\.(\w+)/gm)) assert.ok(Object.hasOwn(PARTS, m[1]), `ui.${m[1]} has no Design System section in PARTS`);
});

test('every link between guides resolves to a guide, and its anchor to a section', () => {
  for (const g of docs.GUIDES) {
    for (const s of g.sections) {
      const text = JSON.stringify(s.blocks);
      for (const m of text.matchAll(/\]\(((?:\.{1,2}\/)[^)\s#]*\.md)(?:#([^)\s"]+))?\)/g)) {
        const target = resolveDocLink(g.id, m[2] ? `${m[1]}#${m[2]}` : m[1]);
        if (!target) continue; // a docs page that is not a guide (STYLING.md, AUDIT.md) is shown as a name
        if (m[2]) assert.ok(target.section, `${g.file}: ${m[1]}#${m[2]} has no such section`);
      }
    }
  }
});

test('there are examples for plugins, vault apps and themes, each copyable and linked', () => {
  for (const kind of ['plugin', 'app', 'theme']) assert.ok(docs.EXAMPLES.some((e) => e.kind === kind), kind);
  const ids = new Set();
  for (const e of docs.EXAMPLES) {
    assert.ok(!ids.has(e.id), `duplicate ${e.id}`);
    ids.add(e.id);
    assert.ok(e.code.trim() && e.links.length, e.id);
    assert.ok(docs.GUIDES.find((g) => g.id === e.guide)?.sections.some((s) => s.id === e.section), e.id);
  }
});

test('links: ui.<part>, a bare part in app code, a .hel- class and theme variables', () => {
  assert.deepEqual(linksIn("ui.button(el, {}); ui.settings.card(el)").map((l) => l.id), ['buttons', 'plugin-only']);
  assert.deepEqual(linksIn('table(el, {})').length, 0);
  assert.deepEqual(linksIn('table(el, {})', { bare: true }).map((l) => l.id), ['tables']);
  assert.deepEqual(linksIn('.hel-badge { border-radius: 0 }').map((l) => l.id), ['badges']);
  assert.deepEqual(linksIn('body { --hel-segment-active-bg: red }').map((l) => l.kind), ['tokens']);
});

test('a plugin part example becomes a vault-app one only when it needs nothing from the plugin', () => {
  assert.equal(forApp("ui.button(el, { text: 'Save' });"), 'import { button } from "./ui-kit.js";\n\nbutton(el, { text: \'Save\' });');
  assert.equal(forApp("ui.confirm(app, { title: 'X' });"), null);
  assert.equal(forApp("ui.settings.card(el, {});"), null);
  assert.match(forApp('ui.table<Plugin>(el, { rows });'), /^import \{ table \}[\s\S]*\ntable\(el/);
});

test('blocks: headings, paragraphs, lists, fenced code and tables with escaped pipes', () => {
  const b = blocksOf('# T\n\nOne\ntwo.\n\n- a\n  more\n- b\n\n```ts\nx()\n```\n\n| A | B |\n| --- | --- |\n| `a\\|b` | c |\n');
  assert.deepEqual(b, [
    { heading: 'T', level: 1 },
    { text: 'One two.' },
    { list: ['a more', 'b'] },
    { code: 'x()', lang: 'ts' },
    { table: { head: ['A', 'B'], rows: [['`a|b`', 'c']] } },
  ]);
});
