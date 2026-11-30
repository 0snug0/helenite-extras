// Apps/Design System: its generated files are fresh, and the app stands on its own committed files.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { APP, adapt, appSections, galleryFile, outputs, sha1 } from '../scripts/design-system-app.mjs';

const gallery = galleryFile();
const stale = (name) => `Apps/Design System/${name} is stale: run node scripts/design-system-app.mjs`;
const read = (name) => readFileSync(join(APP, name), 'utf8');
const { SECTIONS } = await import(pathToFileURL(join(APP, 'sections.js')).href);

test('vendor/ui-kit.js and ui-kit.css are what the generator makes from packages/ui-kit', async () => {
  const files = await outputs(null);
  assert.deepEqual(Object.keys(files).sort(), ['ui-kit.css', 'vendor/ui-kit.js']);
  for (const [name, text] of Object.entries(files)) assert.ok(read(name) === text, stale(name));
});

test('sections.js is what the generator makes from the Settings gallery', { skip: !gallery && 'no Helenite app checkout here' }, async () => {
  assert.ok(read('sections.js') === (await outputs(gallery))['sections.js'], stale('sections.js'));
});

test('every demo has its own id, and a function beside the same code as text', () => {
  const ids = SECTIONS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const s of SECTIONS) {
    assert.ok(s.title && typeof s.row === 'boolean', s.id);
    assert.equal(s.run.toString(), `(ui, el) => {\n${s.code}\n}`, s.id);
  }
});

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.name.startsWith('.') ? [] : e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));

test('the app imports and names only files inside its own folder', () => {
  const manifest = read('app.md');
  assert.match(manifest, /^id: design-system$/m);
  for (const m of manifest.matchAll(/^\s+(?:entry|style): (.+)$/gm)) assert.ok(existsSync(join(APP, m[1])), m[1]);
  for (const file of files(APP).filter((f) => f.endsWith('.js') && !f.endsWith('ui-kit.js'))) {
    // Static imports at the start of a line; a demo's text holds none.
    for (const m of readFileSync(file, 'utf8').matchAll(/^import\s[^;\n]*?from "([^"]+)";/gm)) {
      assert.match(m[1], /^\.\.?\//, `${file}: ${m[1]}`);
      const target = join(dirname(file), m[1]);
      assert.ok(!relative(APP, target).startsWith('..') && existsSync(target), `${file}: ${m[1]}`);
    }
  }
});

test('a gallery demo follows by itself, loses `app`, and stops the generator when an adaptation no longer fits', () => {
  const none = { edits: {}, rewritten: {} };
  assert.equal(adapt({ id: 'x', code: "ui.confirm(app, { title: 'T' });" }, none), "ui.confirm({ title: 'T' });");
  assert.equal(adapt({ id: 'x', code: 'a();\nb();' }, { ...none, edits: { x: [['b()', 'c()']] } }), 'a();\nc();');
  assert.throws(() => adapt({ id: 'x', code: 'a();' }, { ...none, edits: { x: [['b()', 'c()']] } }), /no longer holds exactly once/);
  assert.throws(() => adapt({ id: 'x', code: 'b();b();' }, { ...none, edits: { x: [['b()', 'c()']] } }), /no longer holds exactly once/);
  for (const code of ['ui.dialog(app, {});', 'ui.settings.card(el, {});', 'f({ app });', 'new AbstractInputSuggest(el);', 'app.workspace.getActiveFile();']) {
    assert.throws(() => adapt({ id: 'x', code }, none), /only a plugin has/, code);
  }
  assert.equal(adapt({ id: 'x', code: "ui.chip(el, 'my app'); // or app, in a plugin" }, none), "ui.chip(el, 'my app'); // or app, in a plugin");
  assert.throws(() => adapt({ id: 'pane-header', code: 'changed();' }, { edits: {}, rewritten: { 'pane-header': { sha1: sha1('before();') } } }), /has changed since/);
});

test('a frame.mjs entry for a demo the gallery no longer has stops the generator', () => {
  assert.throws(() => appSections([{ id: 'buttons', title: 'Buttons', code: 'x();' }]), /which the gallery no longer has/);
});
