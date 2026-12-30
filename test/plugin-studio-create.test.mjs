// Plugin Studio's Create page (packages/plugin-studio/src/create): the checks on the form, and the commands it shows run for
// real in a throwaway vault, with this repository's create-helenite in place of the one npx would download.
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
const { emptyForm, project: anyProject, reachable, stepsOf } = await import(pathToFileURL(join(create, 'model.js')).href);
const { command, openSteps, rebuildCommand, scaffoldCommand } = await import(pathToFileURL(join(create, 'commands.js')).href);
const { brief, briefTask, initiativeRequest, initiativeTitle } = await import(pathToFileURL(join(create, 'brief.js')).href);
const { IDEAS } = await import(pathToFileURL(join(create, 'ideas.js')).href);
/** A form with a kind picked: a plugin unless it says otherwise. */
const project = (form) => anyProject({ kind: 'plugin', ...form });
const bin = join(root, 'packages/create-helenite/bin.mjs');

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
  return dir;
}
/**
 * A stand-in `npm` first on PATH: `npm view @helenite/ui-kit version` says 9.9.9, so create-helenite finds the
 * packages' version (with no vendor/packages.json in a checkout it asks npm) without the network.
 */
const stubBin = mkdtempSync(join(tmpdir(), 'plugin-studio-npm-'));
process.on('exit', () => rmSync(stubBin, { recursive: true, force: true }));
writeFileSync(join(stubBin, 'npm'), '#!/bin/sh\n[ "$1 $2 $3" = "view @helenite/ui-kit version" ] && echo 9.9.9 && exit 0\nexit 1\n', { mode: 0o755 });
const env = { ...process.env, PATH: `${stubBin}:${process.env.PATH}` };
/** The command as shown, with this repository's create-helenite in place of the download. */
const run = (cwd, text) => spawnSync('sh', ['-e', '-c', text.replaceAll('npx -y create-helenite@latest', `'${process.execPath}' '${bin}'`)], { cwd, encoding: 'utf8', env });

// Quotes, `$(…)`, backticks, a backslash and a leading hyphen: each is data, never shell syntax.
const NAMES = ["Eric's Notes", 'Say "Hi" $(touch PWNED) `touch PWNED`', 'Back\\slash & co;', '-n', 'Café ✨'];

test('the form says what is wrong before there is a command', () => {
  assert.deepEqual(Object.keys(project({}).errors), ['name']);
  assert.equal(project({}).errors.description, undefined, 'a picked kind needs no description');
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

test('no command or brief needs a helenite-extras checkout: the scaffolder is downloaded or built into Helenite', () => {
  for (const [kind, extra] of [['plugin', {}], ['plugin', { audience: 'just-me', widgets: ['small'] }], ['app', { widgets: ['large'] }], ['app', { template: 'app' }], ['theme', {}], ['idea', {}]]) {
    const p = project({ kind, name: 'X1', description: 'Does it.', ...extra });
    const texts = [brief(p), initiativeRequest(p), ...(kind === 'idea' ? [] : [command(p)])];
    // `helenite-extras/blob/…` is a link to GitHub, not a folder in the vault.
    for (const text of texts) assert.doesNotMatch(text, /packages\/create-helenite|(?<!helenite-)extras\/|pnpm install|(^|\s)scripts\/design-check/m, `${kind}: ${text}`);
  }
  assert.match(command(project({ kind: 'theme', name: 'X1' })), /^npx -y create-helenite@latest '\.helenite\/themes\/X1' --template theme /);
  const app = brief(project({ kind: 'app', name: 'X1' }));
  for (const part of ["node <create-helenite>/bin.mjs 'Apps/X1' --template app-vite", "node <create-helenite>/vendor/scripts/design-check.mjs 'Apps/X1'", 'https://github.com/0snug0/helenite-extras/blob/main/docs/dev/vault-apps.md', 'https://github.com/0snug0/helenite-extras/blob/main/docs/design-system/README.md']) assert.ok(app.includes(part), part);
  assert.ok(!('repo' in emptyForm()) && !('repo' in project({ name: 'X1', repo: 'extras/' })));
});

test('a new form is an idea: three steps, and only a description is needed', () => {
  assert.equal(emptyForm().kind, 'idea');
  assert.equal(anyProject({}).kind, 'idea');
  assert.deepEqual(stepsOf('idea'), ['kind', 'about', 'make']);
  const empty = anyProject({ name: 'a/b', id: 'Bad Id', description: ' \n ' });
  assert.deepEqual(empty.errors, { description: 'Type your idea first.' });
  assert.equal(reachable(empty, 'make'), 'about');
  assert.equal(reachable(empty, 'kind'), 'kind');
  const p = anyProject({ description: 'I want to track my movies', widgets: ['small'] });
  assert.deepEqual([p.ok, p.name, p.id, p.folder, p.widgets], [true, '', '', null, []]);
  assert.equal(reachable(p, 'make'), 'make');
  assert.equal(reachable(p, 'details'), 'kind', 'an idea has no details step');
});

test('an idea brief is the idea word for word and the helenite-idea skill, with nothing to scaffold', () => {
  const idea = 'I want an app that counts words\nin the note I am writing, "live" | `now`';
  const p = anyProject({ description: idea });
  const text = brief(p);
  assert.ok(text.includes(`<idea>\n${idea}\n</idea>`));
  assert.match(text, /Load the helenite-idea skill/);
  assert.match(text, /build nothing until I approve/);
  assert.doesNotMatch(text, /create-helenite|plugin_scaffold|--template/);
  assert.equal(initiativeTitle(p), 'Make: I want an app that counts words');
  assert.ok(initiativeRequest(p).includes(`<brief>\n${briefTask(p)}\n</brief>`));
  const long = anyProject({ description: `${'a'.repeat(59)}✨ and more` });
  assert.equal(initiativeTitle(long), `Make: ${'a'.repeat(59)}✨`, 'cut at 60 characters, never through one');
});

test('the idea box suggests many kinds of idea', () => {
  assert.equal(IDEAS.length, 12);
  assert.equal(new Set(IDEAS).size, 12);
  assert.equal(IDEAS[0], 'I want to track sports scores');
});

test('the design check that create-helenite ships runs away from this repository', { skip: !installed && 'run pnpm install' }, async (t) => {
  const { designCheckBundle } = await import(pathToFileURL(join(root, 'packages/create-helenite/assets.mjs')).href);
  const dir = vault(t);
  writeFileSync(join(dir, 'design-check.mjs'), await designCheckBundle());
  mkdirSync(join(dir, 'App'));
  writeFileSync(join(dir, 'App/app.md'), '---\nid: x\n---\n');
  writeFileSync(join(dir, 'App/view.css'), '.x { color: #ff0000; }\n');
  const check = () => spawnSync(process.execPath, ['design-check.mjs', 'App'], { cwd: dir, encoding: 'utf8' });
  const found = check();
  assert.equal(found.status, 1, found.stderr);
  assert.match(found.stdout, /view\.css:1[\s\S]*1 finding/);
  writeFileSync(join(dir, 'App/view.css'), '.x { color: var(--text-normal); }\n');
  assert.equal(check().status, 0);
});

test('the form has a step per screen, and a step past a wrong field shows that field', () => {
  assert.deepEqual(stepsOf('plugin'), ['kind', 'about', 'details', 'make']);
  assert.deepEqual(stepsOf('theme'), ['kind', 'about', 'make']);
  assert.equal(reachable(project({}), 'make'), 'about');
  assert.equal(reachable(project({ name: 'Fine' }), 'make'), 'make');
  assert.equal(reachable(project({ kind: 'theme', name: 'Fine' }), 'details'), 'kind', 'a theme has no details step');
});

test('a plugin brief is the plugin-creator brief: known rows answered, the rest marked unclear', () => {
  const shared = brief(project({ name: 'Queries', surfaces: ['view', 'code-block'], settings: 'Date format\nEmpty text' }));
  for (const part of ['| Audience | Shareable |', '| Scope | One project |', '| Surfaces | Code block, View |', '| Settings | Date format; Empty text |', 'ask (in one wizard) only for the rows marked unclear', 'create-helenite']) assert.ok(shared.includes(part), part);
  const mine = brief(project({ name: 'Queries', audience: 'just-me', scope: 'home', surfaces: ['view'] }));
  for (const part of ['| Audience | Just me |', '| Surfaces | View |', '| Settings | propose them yourself','plugin_scaffold {id: "queries", name: "Queries", scope: "global", template: "sidebar-view"}', 'plugin_reload']) assert.ok(mine.includes(part), part);
  assert.ok(brief(project({ name: 'Queries' })).includes('| Surfaces | unclear: decide from the description |'));
  assert.ok(!mine.includes('bin.mjs'), 'a single-file plugin is not scaffolded with create-helenite');
});

test('screens default to reactive, and decide where the view opens', () => {
  assert.deepEqual([project({ name: 'N1' }).screens, project({ name: 'N1' }).placements], ['reactive', ['tab', 'sidebar', 'embed']]);
  assert.deepEqual(project({ name: 'N1', screens: 'desktop' }).placements, ['tab']);
  assert.deepEqual(project({ name: 'N1', screens: 'mobile' }).placements, ['tab', 'sidebar']);
  assert.equal(project({ name: 'N1', screens: 'watch' }).screens, 'reactive', 'only the listed choices');
  assert.match(brief(project({ name: 'N1' })), /\| Screens \| Reactive: every screen and action works/);
  assert.match(brief(project({ name: 'N1', screens: 'desktop' })), /\| Screens \| Desktop only: .*isDesktopOnly: true/);
  assert.doesNotMatch(brief(project({ name: 'N1', screens: 'mobile' })), /isDesktopOnly/);
  assert.doesNotMatch(brief(project({ kind: 'theme', name: 'N1' })), /Screens|widget/i);
});

test('a widget is in the brief only when a size is picked', () => {
  const none = project({ name: 'N1', widgetShows: 'The score' });
  assert.deepEqual([none.widgets, none.widgetShows], [[], ''], 'text with no size is ignored');
  assert.match(brief(none), /\| Widgets \| none, unless the description asks for one \|/);
  assert.doesNotMatch(brief(project({ kind: 'app', name: 'N1' })), /widget/i);
  const some = project({ name: 'N1', widgets: ['huge', 'medium', 'small'], widgetShows: 'Small: the score\nOption: which team' });
  assert.deepEqual(some.widgets, ['small', 'medium'], 'unknown sizes are dropped');
  assert.match(brief(some), /\| Widgets \| Small, Medium\. Shows: Small: the score; Option: which team\. Follow https:\/\/github\.com\/0snug0\/helenite-extras\/blob\/main\/packages\/helenite-cc\/skills\/helenite-plugin-creator\/widgets\.md \|/);
  assert.match(brief(project({ kind: 'app', name: 'N1', widgets: ['large'] })), /Add a widget in these sizes: Large\. It shows: propose it\. Follow https:\S+\/helenite-plugin-creator\/widgets\.md\./);
  assert.match(brief(project({ name: 'N1', audience: 'just-me', widgets: ['small'] })), /template: "sidebar-view"/);
  assert.match(brief(project({ name: 'N1', audience: 'just-me' })), /template: "settings-tab"/);
  assert.deepEqual(project({ kind: 'theme', name: 'N1', widgets: ['small'] }).widgets, [], 'a theme has no widget');
});

test('app-vite: the project is made in the app folder and built into build/; an app that is there stops it', (t) => {
  const dir = vault(t);
  const p = project({ kind: 'app', name: "Eric's Books", id: 'books', description: 'Lists "books".' });
  assert.equal(p.template, 'app-vite', 'a new app is built with Vite by default');
  assert.doesNotMatch(scaffoldCommand(p), /--app-dir/);
  const r = run(dir, scaffoldCommand(p));
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(dir, "Apps/Eric's Books/src/main.jsx")), 'the source is in the app folder');
  assert.match(readFileSync(join(dir, "Apps/Eric's Books/app.md"), 'utf8'), /^id: books$/m);
  assert.match(readFileSync(join(dir, "Apps/Eric's Books/.gitignore"), 'utf8'), /^node_modules\/\nbuild\/$/m);
  assert.ok(!existsSync(join(dir, "Apps/Eric's Books/helenite.json")));
  assert.ok(!existsSync(join(dir, "Apps/Eric's Books/node_modules")));
  const again = run(dir, command(p));
  assert.notEqual(again.status, 0);
  assert.match(again.stderr, /Apps\/Eric's Books is already there/);
  assert.match(command(p), /npm install && npm run build\)$/);
  assert.match(rebuildCommand(p), /^\(cd .*Apps\/Eric.*Books.* && npm run build\)$/);
  assert.ok(openSteps(p).some((s) => s.includes("Apps/Eric's Books/src") && s.includes('Reload')));
});

test('an app starts with a database, or from notes when the form names a folder, and the agent decides without asking', (t) => {
  const own = project({ kind: 'app', name: 'Games' });
  assert.doesNotMatch(scaffoldCommand(own), /--data/, 'the database is the default');
  for (const p of [own, project({ kind: 'app', name: 'Games', template: 'app' })]) assert.match(brief(p), /Where its data is kept: decide it yourself with storage\.md .*do not ask me about it\..*under "Where your data is kept"/);
  for (const kind of ['plugin', 'theme']) assert.doesNotMatch(brief(project({ kind, name: 'Games' })), /storage\.md/);
  const notes = project({ kind: 'app', name: 'Books', notes: 'Books/**' });
  assert.match(scaffoldCommand(notes), / --data notes /);
  assert.doesNotMatch(scaffoldCommand(project({ kind: 'app', name: 'Books', notes: 'Books/**', template: 'app' })), /--data/, 'only the Vite template takes it');
  const dir = vault(t);
  assert.equal(run(dir, scaffoldCommand(notes)).status, 0);
  assert.match(readFileSync(join(dir, 'Apps/Books/app.md'), 'utf8'), /^vault: \{ read:/m);
});

test('typed control characters never reach the command or the brief', () => {
  const p = project({ name: 'Clean', description: 'one\x1b[201~\r\ntwo\x00three' });
  for (const text of [command(p), brief(p)]) assert.doesNotMatch(text, /[\x00-\x08\x0b-\x1f\x7f]/);
  assert.match(scaffoldCommand(p), /--description 'one \[201~ two three'/);
});

test('a picked kind is drawn and approved before it is built, as Quick Create says', () => {
  for (const kind of ['plugin', 'app', 'theme']) assert.match(brief(project({ kind, name: 'N1' })), /Before you build anything, .*draw it as mockups in Designs\/N1\.md, then wait for my approval/);
});

test('+ Work Queue asks the agent to file the whole brief as one initiative with queue_add (HELENITE-421)', () => {
  for (const [kind, noun] of [['plugin', 'plugin'], ['app', 'project app'], ['theme', 'theme']]) {
    const p = project({ kind, name: 'Reading list', id: 'reading-list', description: 'List my books.' });
    const text = initiativeRequest(p);
    assert.match(text, /queue_add once/);
    assert.match(text, /kind: "initiative"/);
    assert.match(text, /do not build it yourself/);
    assert.equal(initiativeTitle(p), `Make the ${noun} Reading list`);
    assert.ok(text.includes(`title: Make the ${noun} Reading list`), kind);
    assert.ok(text.includes(`<brief>\n${briefTask(p)}\n</brief>`), kind);
    assert.doesNotMatch(text, /How should this .* go ahead\?/, 'the initiative path asks nothing: it files the whole brief');
  }
});

test('the brief asks quick start or add to queue before any scaffold, build or write, and both paths are written out (HELENITE-14)', () => {
  for (const [kind, noun] of [['plugin', 'plugin'], ['app', 'project app'], ['theme', 'theme']]) {
    const p = project({ kind, name: 'Reading list', id: 'reading-list', description: 'List my books.' });
    const text = brief(p);
    const question = text.indexOf(`"How should this ${noun} go ahead?"`);
    assert.ok(question >= 0, `${kind}: the question is asked`);
    assert.match(text, /ask me one question with the wizard tool/, kind);
    assert.match(text, /- Add to queue \(recommended\): file the brief as an initiative in the work queue, and build nothing\./, kind);
    assert.match(text, /- Quick start: build it now/, kind);
    // Nothing that scaffolds, writes or builds comes before the question.
    assert.ok(question < text.indexOf('\n1. '), `${kind}: the question comes before the first step (the scaffold)`);
    assert.ok(question < text.indexOf('<brief>'), `${kind}: the question comes before the brief`);
    // Quick start runs the brief's steps as they are today.
    assert.ok(text.includes(`<brief>\n${briefTask(p)}\n</brief>`), `${kind}: quick start has the same steps`);
    assert.match(text, /Quick start: do every step of the brief below, in order\./, kind);
    // Add to queue files the brief as an initiative and stops there.
    assert.match(text, /Add to queue: call queue_add once, with kind: "initiative", the title "Make the .*Reading list"/, kind);
    assert.match(text, /Do not scaffold, write, build, install, reload or check anything\./, kind);
  }
  // An idea keeps its own flow: no choice, helenite-idea asks first.
  assert.doesNotMatch(brief(project({ kind: 'idea', description: 'I want an app that counts words' })), /How should this/);
});

test('the brief carries the description, the scaffold flags, the folders not to overwrite and the design-system rule', () => {
  const p = project({ name: 'Reading list', description: 'List my books.' });
  const text = brief(p);
  for (const part of ['List my books.', scaffoldCommand(p).replace('npx -y create-helenite@latest', 'node <create-helenite>/bin.mjs'), '"Projects/reading-list" or ".helenite/plugins/reading-list"', 'Never overwrite', 'helenite-plugin-creator', 'docs/design-system/README.md', rebuildCommand(p)]) assert.ok(text.includes(part), part);
  assert.match(brief(project({ kind: 'app', name: 'Reading list', template: 'app' })), /ui-kit\.js[\s\S]*app_open reading-list/);
  const vite = brief(project({ kind: 'app', name: 'Reading list', screens: 'desktop', notes: 'Books/**' }));
  for (const part of ['helenite-app-frameworks', 'useRoute', 'Screens: Desktop only', '`placement: [tab]`', 'Books/**', 'npm run build', 'app_open reading-list', 'design-check.mjs \'Apps/Reading list\'', 'Apps/Reading list/build']) assert.ok(vite.includes(part), part);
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

const node = (cwd, ...args) => spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8', env });

test('app-vite: the app.md written into the app folder has its placeholders filled in, and the build goes to build/', (t) => {
  const dir = vault(t);
  const r = node(dir, 'Apps/Built', '--template', 'app-vite', '--name', 'Built', '--description', 'Built here.');
  assert.equal(r.status, 0, r.stderr);
  const manifest = readFileSync(join(dir, 'Apps/Built/app.md'), 'utf8');
  assert.doesNotMatch(manifest, /\{\{/);
  assert.match(manifest, /^description: "Built here\."$/m);
  const config = readFileSync(join(dir, 'Apps/Built/vite.config.mjs'), 'utf8');
  assert.match(config, /outDir = join\(here, "build"\)/);
  assert.doesNotMatch(config, /appDir|helenite-app-md/);
  assert.match(r.stdout, /build\/view\.js/);
  assert.doesNotMatch(r.stdout, /Apps\/Built is not named/);
  assert.match(node(dir, 'elsewhere/Built', '--template', 'app-vite', '--name', 'Built').stdout, /<vault>\/Apps\/Built/);
});

test('--app-dir is refused with the way forward', (t) => {
  const dir = vault(t);
  for (const flag of [['--app-dir', 'Apps/Built'], ['--app-dir=Apps/Built']]) {
    const r = node(dir, 'src-project', '--template', 'app-vite', ...flag);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /--app-dir is gone: create it in the app's own folder \(<project>\/Apps\/<Name>\); its build writes into build\/ there\./);
    assert.ok(!existsSync(join(dir, 'src-project')));
  }
});

/** An old-style project outside the vault (helenite.json with appDir) and the app folder it built into. */
function oldProject(dir, { appHolds = {} } = {}) {
  const project = join(dir, 'old/books');
  const appDir = join(dir, 'vault/Apps/Books');
  const made = node(dir, project, '--template', 'app-vite', '--name', 'Books');
  assert.equal(made.status, 0, made.stderr);
  // What the old template had: appDir in helenite.json, a vite.config.mjs that builds there, built files and node_modules.
  writeFileSync(join(project, 'helenite.json'), JSON.stringify({ appDir: '../../vault/Apps/Books' }));
  writeFileSync(join(project, 'vite.config.mjs'), `import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
const here = dirname("x");
const config = existsSync(join(here, "helenite.json")) ? JSON.parse(readFileSync(join(here, "helenite.json"), "utf8")) : {};
const outDir = config.appDir ? resolve(here, config.appDir) : here;
export default {
	plugins: [
		{ name: "helenite-app-md", closeBundle() { if (outDir !== here) copyFileSync(join(here, "app.md"), join(outDir, "app.md")); } },
	],
	build: { outDir, emptyOutDir: false, // outDir may be the app folder itself
	},
};
`);
  mkdirSync(join(project, 'node_modules/x'), { recursive: true });
  writeFileSync(join(project, 'node_modules/x/i.js'), '');
  writeFileSync(join(project, 'view.js'), 'built at the root');
  mkdirSync(join(project, '.git'));
  mkdirSync(appDir, { recursive: true });
  writeFileSync(join(appDir, 'app.md'), 'old manifest');
  writeFileSync(join(appDir, 'view.js'), 'old build');
  writeFileSync(join(appDir, 'view.css'), 'old css');
  for (const [name, text] of Object.entries(appHolds)) writeFileSync(join(appDir, name), text);
  return { project, appDir };
}

test('--adopt --dry-run only says what it would do', (t) => {
  const dir = vault(t);
  const { project, appDir } = oldProject(dir);
  const r = node(dir, '--adopt', project, '--dry-run');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Would adopt/);
  assert.equal(readFileSync(join(appDir, 'app.md'), 'utf8'), 'old manifest');
  assert.ok(!existsSync(join(appDir, 'src')) && !existsSync(join(appDir, '.gitignore')));
});

test('--adopt moves the source into the app folder and leaves the old project alone', (t) => {
  const dir = vault(t);
  const { project, appDir } = oldProject(dir);
  const before = readdirSync(project).sort();
  const r = node(dir, '--adopt', project);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /npm install/);
  assert.match(readFileSync(join(appDir, 'app.md'), 'utf8'), /^id: books$/m, "the project's app.md replaces the folder's");
  assert.ok(existsSync(join(appDir, 'src/main.jsx')) && existsSync(join(appDir, 'package.json')));
  for (const gone of ['view.js', 'view.css', 'helenite.json', 'node_modules', '.git']) assert.ok(!existsSync(join(appDir, gone)), gone);
  assert.match(readFileSync(join(appDir, '.gitignore'), 'utf8'), /^node_modules\/\nbuild\/$/m);
  const config = readFileSync(join(appDir, 'vite.config.mjs'), 'utf8');
  assert.match(config, /const outDir = join\(here, "build"\);/);
  assert.match(config, /emptyOutDir: true/);
  assert.doesNotMatch(config, /helenite-app-md|appDir/);
  assert.deepEqual(readdirSync(project).sort(), before, 'the old project is untouched');
  assert.equal(readFileSync(join(project, 'view.js'), 'utf8'), 'built at the root');
});

test('--adopt refuses an app folder that holds other files, and changes nothing', (t) => {
  const dir = vault(t);
  const { project, appDir } = oldProject(dir, { appHolds: { 'notes.md': 'mine' } });
  const r = node(dir, '--adopt', project);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /In the way: notes\.md/);
  assert.equal(readFileSync(join(appDir, 'view.js'), 'utf8'), 'old build');
  assert.ok(!existsSync(join(appDir, 'src')));
  assert.equal(node(dir, '--adopt', join(dir, 'nothing')).status, 1);
});
