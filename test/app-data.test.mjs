// create-helenite --template app-vite --data db|notes: what each starter holds, and the database one for real: its
// migration and SQL run in SQLite behind the api an app gets, on the Mac and online, its screen is built and used in jsdom, and check:db is run.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { linkDependencies } from './link-dependencies.mjs';
import { online } from './web-page.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const bin = join(root, 'packages/create-helenite/bin.mjs');
const skip = !existsSync(join(root, 'node_modules/esbuild')) && 'run pnpm install';

function scaffold(t, ...flags) {
  const work = mkdtempSync(join(tmpdir(), 'app-data-'));
  t.after(() => rmSync(work, { recursive: true, force: true }));
  const dir = join(work, 'Apps/Board games');
  const r = spawnSync(process.execPath, [bin, dir, '--template', 'app-vite', '--name', 'Board games', '--packages', 'local', ...flags], { encoding: 'utf8' });
  return { dir, r, read: (f) => readFileSync(join(dir, f), 'utf8') };
}
const npm = (dir, script) => {
  const r = spawnSync('npm', ['run', script], { cwd: dir, encoding: 'utf8' });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
};

/** The same, as the app gets it at a Helenite address: the web shim asks the page around its frame (test/web-page.mjs). */
async function openOnline(dir, document) {
  const files = readdirSync(join(dir, 'migrations')).sort().map((f) => readFileSync(join(dir, 'migrations', f), 'utf8'));
  return (await (await online(files)).browser({ document })).api.db;
}

/** The app's `api.db` over a real SQLite database made by its own migrations. */
async function openDb(dir) {
  const { DatabaseSync } = await import('node:sqlite');
  const raw = new DatabaseSync(':memory:');
  for (const f of readdirSync(join(dir, 'migrations')).sort()) raw.exec(readFileSync(join(dir, 'migrations', f), 'utf8'));
  const listeners = new Set();
  let n = 0;
  return {
    query: async (sql, params = []) => raw.prepare(sql).all(...params).map((r) => ({ ...r })),
    run: async (sql, params = []) => {
      const { changes } = raw.prepare(sql).run(...params);
      listeners.forEach((cb) => cb({ tables: ['items'] }));
      return { changes };
    },
    onChange: (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    id: () => `id-${++n}`,
    now: () => new Date(Date.now() + n).toISOString(),
    listeners,
  };
}

async function until(what, check) {
  for (let i = 0; i < 200; i++) {
    if (check()) return;
    await new Promise((done) => setTimeout(done, 10));
  }
  assert.fail(`never happened: ${what}`);
}

test('--data: a database unless notes are asked for, and only for app-vite', (t) => {
  const db = scaffold(t);
  assert.equal(db.r.status, 0, db.r.stderr);
  assert.match(db.read('app.md'), /^database: true$/m);
  assert.doesNotMatch(db.read('app.md'), /^vault:/m, 'it asks for no notes');
  assert.ok(existsSync(join(db.dir, 'migrations/0001-start.sql')) && existsSync(join(db.dir, 'src/data/items.js')));
  assert.equal(JSON.parse(db.read('package.json')).scripts['check:db'], 'node scripts/check-db.mjs');

  const notes = scaffold(t, '--data', 'notes');
  assert.equal(notes.r.status, 0, notes.r.stderr);
  assert.match(notes.read('app.md'), /^vault: \{ read: \["\*\*\/\*\.md"\], write: \[\] \}$/m);
  assert.doesNotMatch(notes.read('app.md'), /^database:/m);
  assert.match(notes.read('src/App.jsx'), /useNotes/);
  assert.ok(!existsSync(join(notes.dir, 'migrations')) && !existsSync(join(notes.dir, 'src/data')));
  assert.equal(JSON.parse(notes.read('package.json')).devDependencies['@electric-sql/pglite'], undefined);

  assert.match(scaffold(t, '--data', 'mongo').r.stderr, /--data must be one of db, notes/);
  const site = spawnSync(process.execPath, [bin, join(notes.dir, '../Site'), '--template', 'app-site', '--data', 'db'], { encoding: 'utf8' });
  assert.match(site.stderr, /--data is for --template app-vite/);
});

for (const framework of ['preact', 'vanilla']) for (const ds of ['none', 'modern']) {
  test(`database starter, ${framework}, design system ${ds}: add an item, open it again, and it is still there`, { skip }, async (t) => {
    const { dir, r } = scaffold(t, '--framework', framework, '--design-system', ds);
    assert.equal(r.status, 0, r.stderr);
    linkDependencies(dir);
    const built = npm(dir, 'build');
    assert.equal(built.status, 0, built.out);
    const checked = npm(dir, 'check:db');
    assert.equal(checked.status, 0, checked.out);
    assert.match(checked.out, /1 migration and 4 statements run on SQLite and Postgres/);

    const { JSDOM } = createRequire(join(root, 'packages/helenite-docs-app/package.json'))('jsdom');
    const { window } = new JSDOM('<div id="a"></div><div id="b"></div>', { pretendToBeVisual: true });
    const before = {};
    for (const k of ['window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame']) { before[k] = globalThis[k]; globalThis[k] = k === 'window' ? window : window[k]?.bind?.(window) ?? window[k]; }
    globalThis.document = window.document;
    t.after(() => Object.assign(globalThis, before));
    const { default: mount } = await import(pathToFileURL(join(dir, 'build/view.js')).href);
    for (const db of [await openDb(dir), await openOnline(dir, window.document)]) await use(window, mount, db);
  });
}

/** Uses the app as a person does, on a database that starts empty. */
async function use(window, mount, db) {
  const a = window.document.getElementById('a');
  const close = await mount(a, { db });
  await until('the empty state', () => a.textContent.includes('Nothing here yet'));
  assert.match(a.textContent, /Press \+ to add the first one\./);
  const add = () => a.querySelector('button[aria-label="Add"]');
  const key = (el, name) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true }));

  add().click();
  await until('the line opens', () => a.querySelector('input'));
  key(a.querySelector('input'), 'Escape');
  await until('Esc closes it', () => !a.querySelector('input'));

  add().click();
  await until('the line opens again, with the focus', () => a.querySelector('input') && window.document.activeElement === a.querySelector('input'));
  const input = a.querySelector('input');
  input.value = '  Cascadia ';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  a.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  await until('the item shows', () => a.querySelectorAll('li').length === 1);
  assert.equal(a.querySelector('li').textContent, 'CascadiaToday');
  await until('the line is closed', () => !a.querySelector('input'));
  assert.doesNotMatch(a.textContent, /Nothing here yet/);
  await close();
  if (db.listeners) assert.equal(db.listeners.size, 0, 'closing the view lets go of the database');
  assert.equal(a.innerHTML, '');

  const b = window.document.getElementById('b');
  const closeAgain = await mount(b, { db });
  await until('the item is still there', () => b.querySelector('li')?.textContent === 'CascadiaToday');
  await closeAgain();

  // A database that cannot be read says so.
  const closeFailed = await mount(b, { db: { ...db, query: async () => { throw new Error('no such table'); } } });
  await until('the error shows', () => /Could not read the list: no such table/.test(b.textContent));
  await closeFailed();
}

test('the data functions rename and remove', { skip }, async (t) => {
  const { dir } = scaffold(t);
  const items = await import(pathToFileURL(join(dir, 'src/data/items.js')).href);
  for (const db of [await openDb(dir), await openOnline(dir)]) {
    const id = await items.add(db, 'Azul');
    await items.rename(db, id, 'Azul: Summer Pavilion');
    assert.deepEqual((await items.list(db)).map((i) => i.title), ['Azul: Summer Pavilion']);
    await items.remove(db, id);
    assert.deepEqual(await items.list(db), []);
  }
});

test('check:db names what does not run on both, a bad file name and SQL in a screen', { skip }, (t) => {
  const { dir, read } = scaffold(t);
  linkDependencies(dir);
  const items = read('src/data/items.js');
  writeFileSync(join(dir, 'src/data/items.js'), items.replace('remove: "delete', 'day: "select strftime(\'%Y\', created_at) as year from items",\n\tnope: "select rating from items",\n\tremove: "delete'));
  writeFileSync(join(dir, 'src/Screen.jsx'), 'export const all = (db) => db.query("select 1 as one");\n');
  let r = npm(dir, 'check:db');
  assert.equal(r.status, 1);
  assert.match(r.out, /src\/data\/items\.js day on Postgres: .*strftime/);
  assert.doesNotMatch(r.out, /items\.js day on SQLite/);
  assert.match(r.out, /items\.js nope on SQLite: .*rating/);
  assert.match(r.out, /items\.js nope on Postgres: .*rating/);
  assert.match(r.out, /src\/Screen\.jsx:1: SQL belongs in src\/data\//);

  writeFileSync(join(dir, 'migrations/2-more.sql'), 'alter table items add column rating bigint;');
  writeFileSync(join(dir, 'migrations/0002-bad.sql'), 'create tabel plays (id text);');
  r = npm(dir, 'check:db');
  assert.match(r.out, /migrations\/2-more\.sql: name it with four digits/);
  assert.match(r.out, /migrations\/0002-bad\.sql on SQLite: /);
  assert.match(r.out, /migrations\/0002-bad\.sql on Postgres: /);
});
