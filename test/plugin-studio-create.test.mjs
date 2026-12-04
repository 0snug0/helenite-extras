// Plugin Studio's Create page (packages/plugin-studio/src/create): the checks on the form, and the commands it shows run for
// real in a throwaway vault whose packages/ is this repository's.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const create = join(root, 'packages/plugin-studio/src/create');
const { project, reachable, stepsOf } = await import(pathToFileURL(join(create, 'model.js')).href);
const { command, openSteps, rebuildCommand, scaffoldCommand } = await import(pathToFileURL(join(create, 'commands.js')).href);
const { brief, initiativeRequest, initiativeTitle } = await import(pathToFileURL(join(create, 'brief.js')).href);

/** esbuild (the ui-kit bundle) and TypeScript (the plugin's types) come with `pnpm install`. */
const installed = (() => {
  try {
    const require = createRequire(join(root, 'packages/create-helenite/assets.mjs'));
    require.resolve('esbuild');
    return true;
  } catch {
    return false;
  }
})();

function vault(t) {
  const dir = mkdtempSync(join(tmpdir(), 'plugin-studio-vault-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  symlinkSync(join(root, 'packages'), join(dir, 'packages'));
  symlinkSync(join(root, 'templates'), join(dir, 'templates'));
  return dir;
}
/** The command as shown, less the install this repository has already had. */
const run = (cwd, text) => spawnSync('sh', ['-e', '-c', text.replace(/pnpm install &&\n/, '')], { cwd, encoding: 'utf8' });

// Quotes, `$(…)`, backticks, a backslash and a leading hyphen: each is data, never shell syntax.
const NAMES = ["Eric's Notes", 'Say "Hi" $(touch PWNED) `touch PWNED`', 'Back\\slash & co;', '-n', 'Café ✨'];

test('the form says what is wrong before there is a command', () => {
  assert.deepEqual(Object.keys(project({}).errors), ['name']);
  assert.ok(project({ name: 'a/b' }).errors.name);
  assert.ok(project({ name: '.hidden' }).errors.name);
  assert.ok(project({ name: '2048' }).errors.id, 'a plugin needs an id');
  assert.ok(project({ name: '2048', id: 'game-2048' }).ok);
  assert.ok(project({ name: 'X', id: 'Bad Id' }).errors.id);
  assert.ok(project({ name: 'Core', id: 'core-thing' }).errors.id);
  assert.ok(project({ kind: 'app', name: 'Plugin Studio' }).errors.id);
  assert.ok(project({ kind: 'app', name: 'Design System' }).errors.id);
  assert.ok(project({ kind: 'theme', name: '80s' }).ok, 'a theme has no id');
});

test('each kind goes where Helenite loads it from', () => {
  assert.deepEqual([project({ name: 'My Thing' }).folder, project({ name: 'My Thing' }).installed], ['Projects/my-thing', '.helenite/plugins/my-thing']);
  assert.equal(project({ kind: 'app', name: 'My Thing' }).folder, 'Apps/My Thing');
  assert.equal(project({ kind: 'theme', name: 'My Thing' }).folder, '.helenite/themes/My Thing');
});

test('in the app repository the scaffolder is under extras/, and nothing is installed first', () => {
  const p = project({ kind: 'app', name: 'X1', template: 'app', repo: 'extras/' });
  assert.match(command(p), /^node extras\/packages\/create-helenite\/bin\.mjs /);
  assert.match(brief(p), /extras\/docs\/design-system\/README\.md/);
  assert.match(command(project({ kind: 'app', name: 'X1', template: 'app' })), /^pnpm install &&\nnode packages\//);
  assert.match(command(project({ kind: 'app', name: 'X1', repo: 'extras/' })), /\nnode extras\/packages\/create-helenite\/bin\.mjs "\$HOME\/\.helenite-app-src\/x1" --template app-vite /);
  assert.match(command(project({ kind: 'theme', name: 'X1' })), /^node packages\//);
  assert.equal(project({ name: 'X1', repo: '; rm -rf /' }).repo, '', 'only the listed places');
});

test('the form has a step per screen, and a step past a wrong field shows that field', () => {
  assert.deepEqual(stepsOf('plugin'), ['kind', 'about', 'details', 'make']);
  assert.deepEqual(stepsOf('theme'), ['kind', 'about', 'make']);
  assert.equal(reachable(project({}), 'make'), 'about');
  assert.equal(reachable(project({ name: 'Fine' }), 'make'), 'make');
  assert.equal(reachable(project({ kind: 'app', name: 'Fine', placements: [] }), 'make'), 'details');
  assert.equal(reachable(project({ kind: 'theme', name: 'Fine' }), 'details'), 'kind', 'a theme has no details step');
});

test('a plugin brief is the plugin-creator brief: known rows answered, the rest marked unclear', () => {
  const shared = brief(project({ name: 'Queries', surfaces: ['view', 'code-block'], settings: 'Date format\nEmpty text' }));
  for (const part of ['| Audience | Shareable |', '| Scope | This vault |', '| Surfaces | Code block, Sidebar view |', '| Settings | Date format; Empty text |', 'ask (in one wizard) only for the rows marked unclear', 'create-helenite']) assert.ok(shared.includes(part), part);
  const mine = brief(project({ name: 'Queries', audience: 'just-me', scope: 'home', surfaces: ['view'] }));
  for (const part of ['| Audience | Just me |', '| Surfaces | Sidebar view |', '| Settings | propose them yourself','plugin_scaffold {id: "queries", name: "Queries", scope: "global", template: "sidebar-view"}', 'plugin_reload']) assert.ok(mine.includes(part), part);
  assert.ok(brief(project({ name: 'Queries' })).includes('| Surfaces | unclear: decide from the description |'));
  assert.ok(!mine.includes('bin.mjs'), 'a single-file plugin is not scaffolded with create-helenite');
});

test('app-vite: the project goes outside the vault and the build writes the app; an app that is there stops it', (t) => {
  const dir = vault(t);
  const home = join(dir, 'home');
  mkdirSync(home);
  const p = project({ kind: 'app', name: "Eric's Books", id: 'books', description: 'Lists "books".' });
  assert.equal(p.template, 'app-vite', 'a new app is built with Vite by default');
  const r = spawnSync('sh', ['-e', '-c', scaffoldCommand(p).replace(/pnpm install &&\n/, '')], { cwd: dir, encoding: 'utf8', env: { ...process.env, HOME: home } });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(home, '.helenite-app-src/books/src/main.jsx')), 'the source is outside the vault');
  assert.match(readFileSync(join(dir, "Apps/Eric's Books/app.md"), 'utf8'), /^id: books$/m);
  assert.ok(!existsSync(join(dir, "Apps/Eric's Books/node_modules")));
  const again = spawnSync('sh', ['-e', '-c', command(p).replace(/pnpm install &&\n/, '')], { cwd: dir, encoding: 'utf8', env: { ...process.env, HOME: home } });
  assert.notEqual(again.status, 0);
  assert.match(again.stderr, /Apps\/Eric's Books is already there/);
  assert.match(rebuildCommand(p), /^\(cd "\$HOME\/\.helenite-app-src\/books" && npm run build\)$/);
  assert.ok(openSteps(p).some((s) => s.includes('~/.helenite-app-src/books')));
});

test('typed control characters never reach the command or the brief', () => {
  const p = project({ name: 'Clean', description: 'one\x1b[201~\r\ntwo\x00three' });
  for (const text of [command(p), brief(p)]) assert.doesNotMatch(text, /[\x00-\x08\x0b-\x1f\x7f]/);
  assert.match(scaffoldCommand(p), /--description 'one \[201~ two three'/);
});

test('Make it asks the agent to file the whole brief as one initiative with queue_add (HELENITE-421)', () => {
  for (const [kind, noun] of [['plugin', 'plugin'], ['app', 'vault app'], ['theme', 'theme']]) {
    const p = project({ kind, name: 'Reading list', id: 'reading-list', description: 'List my books.' });
    const text = initiativeRequest(p);
    assert.match(text, /queue_add once/);
    assert.match(text, /kind: "initiative"/);
    assert.match(text, /do not build it yourself/);
    assert.equal(initiativeTitle(p), `Make the ${noun} Reading list`);
    assert.ok(text.includes(`title: Make the ${noun} Reading list`), kind);
    assert.ok(text.includes(`<brief>\n${brief(p)}\n</brief>`), kind);
  }
});

test('the brief carries the description, the scaffold command, the folders not to overwrite and the design-system rule', () => {
  const p = project({ name: 'Reading list', description: 'List my books.' });
  const text = brief(p);
  for (const part of ['List my books.', scaffoldCommand(p), '"Projects/reading-list" or ".helenite/plugins/reading-list"', 'Never overwrite', 'helenite-plugin-creator', 'docs/design-system/README.md', rebuildCommand(p)]) assert.ok(text.includes(part), part);
  assert.match(brief(project({ kind: 'app', name: 'Reading list', template: 'app' })), /ui-kit\.js[\s\S]*app_open reading-list/);
  const vite = brief(project({ kind: 'app', name: 'Reading list', placements: ['tab'], notes: 'Books/**' }));
  for (const part of ['helenite-app-frameworks', '--app-dir \'Apps/Reading list\'', 'useRoute', 'It shows in: a tab', 'Books/**', 'npm run build', 'app_open reading-list', 'design-check.mjs "$HOME/.helenite-app-src/reading-list"']) assert.ok(vite.includes(part), part);
  for (const kind of ['plugin', 'app', 'theme']) assert.ok(openSteps(project({ kind, name: 'N1' })).length >= 2);
});

test('a theme needs no id, so a name that makes none still works, and it says only to pick it', (t) => {
  const dir = vault(t);
  const r = run(dir, command(project({ kind: 'theme', name: '80s' })));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Created theme "80s" in [\s\S]*Pick "80s" in Settings, Appearance/);
  assert.doesNotMatch(r.stdout, /Copy /);
});

for (const name of NAMES) {
  test(`theme ${JSON.stringify(name)}: the command writes it into the vault's themes, once`, (t) => {
    const dir = vault(t);
    const p = project({ kind: 'theme', name, description: `It's ${name}` });
    const first = run(dir, command(p));
    assert.equal(first.status, 0, first.stderr);
    const theme = join(dir, '.helenite/themes', name);
    assert.equal(JSON.parse(readFileSync(join(theme, 'manifest.json'), 'utf8')).name, name);
    assert.ok(readFileSync(join(theme, 'README.md'), 'utf8').includes(`It's ${name}`));
    writeFileSync(join(theme, 'theme.css'), '/* mine */');
    const again = run(dir, command(p));
    assert.notEqual(again.status, 0);
    assert.match(again.stderr, /not empty/);
    assert.equal(readFileSync(join(theme, 'theme.css'), 'utf8'), '/* mine */');
    assert.ok(!existsSync(join(dir, 'PWNED')));
  });

  for (const template of ['app', 'app-pages']) {
    test(`${template} ${JSON.stringify(name)}: the command writes an app into Apps/`, { skip: !installed && 'run pnpm install' }, (t) => {
      const dir = vault(t);
      const p = project({ kind: 'app', name, id: 'my-app', template, description: 'Does "things": #1' });
      const r = run(dir, command(p));
      assert.equal(r.status, 0, r.stderr);
      const made = join(dir, 'Apps', name);
      const manifest = readFileSync(join(made, 'app.md'), 'utf8');
      assert.ok(manifest.includes('id: my-app\n'));
      assert.ok(manifest.includes('description: "Does \\"things\\": #1"\n'));
      assert.ok(existsSync(join(made, 'ui-kit.js')));
      assert.ok(!existsSync(join(dir, 'PWNED')));
    });
  }
}

test('a created app draws with design-system parts: no colours, headings or boxes of its own', { skip: !installed && 'run pnpm install' }, (t) => {
  for (const template of ['app', 'app-pages']) {
    const dir = vault(t);
    const p = project({ kind: 'app', name: 'Parts', template });
    assert.equal(run(dir, command(p)).status, 0);
    const made = join(dir, 'Apps/Parts');
    const pages = existsSync(join(made, 'pages')) ? readdirSync(join(made, 'pages')).map((id) => `pages/${id}/index.js`) : [];
    for (const file of ['view.js', 'view.css', ...pages]) {
      const text = readFileSync(join(made, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
      assert.doesNotMatch(text, /#[0-9a-f]{6}\b|\brgba?\(|\bhsla?\(/i, `${template} ${file}`);
      assert.doesNotMatch(text, /createEl\(["'](h[1-6]|button|input|select|table)["']|createElement\(["'](h[1-6]|button|input|select|table)["']|\.style\./, `${template} ${file}`);
    }
  }
});

test('plugin: the project goes to Projects/, and the install step never overwrites a plugin that is there', { skip: !installed && 'run pnpm install' }, (t) => {
  const dir = vault(t);
  const p = project({ name: "Eric's Plugin", description: 'Counts words.' });
  const made = run(dir, scaffoldCommand(p));
  assert.equal(made.status, 0, made.stderr);
  assert.equal(JSON.parse(readFileSync(join(dir, p.folder, 'manifest.json'), 'utf8')).description, 'Counts words.');
  // The build itself needs npm's packages: stand in for it, then run the rest of the command as shown.
  mkdirSync(join(dir, p.folder, 'dist'));
  writeFileSync(join(dir, p.folder, 'dist/main.js'), 'new build');
  const installStep = command(p).slice(command(p).indexOf('mkdir -p .helenite/plugins'));
  assert.equal(run(dir, installStep).status, 0);
  assert.equal(readFileSync(join(dir, p.installed, 'main.js'), 'utf8'), 'new build');
  writeFileSync(join(dir, p.installed, 'main.js'), 'someone else');
  assert.notEqual(run(dir, installStep).status, 0);
  assert.equal(readFileSync(join(dir, p.installed, 'main.js'), 'utf8'), 'someone else');
});

test('plugin: with a plugin of that id installed, the command stops before it writes anything', (t) => {
  const dir = vault(t);
  const p = project({ name: 'Taken' });
  mkdirSync(join(dir, p.installed), { recursive: true });
  const r = run(dir, command(p));
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /\.helenite\/plugins\/taken is already there/);
  assert.ok(!existsSync(join(dir, 'Projects')));
});

test('app-vite --app-dir: the app.md written into the app folder has its placeholders filled in', (t) => {
  const dir = vault(t);
  const r = spawnSync(process.execPath, [join(root, 'packages/create-helenite/bin.mjs'), 'src-project', '--template', 'app-vite', '--name', 'Built', '--description', 'Built elsewhere.', '--app-dir', 'Apps/Built'], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const manifest = readFileSync(join(dir, 'Apps/Built/app.md'), 'utf8');
  assert.doesNotMatch(manifest, /\{\{/);
  assert.match(manifest, /^description: "Built elsewhere\."$/m);
});
