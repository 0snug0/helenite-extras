#!/usr/bin/env node
// create-helenite: scaffolds a Helenite plugin, theme, vault app or multi-page vault app from templates/<template>.
// Guide: docs/dev/getting-started.md in the helenite-extras repository.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { adopt } from './adopt.mjs';
import { claudeMd, CODE_RULES, codeRulesFile, DEFAULT_PACKAGES_SOURCE, heleniteTypes, heleniteVersion, localPackages, packagesVersion, pagesShell, uiKitBundle, webStyles } from './assets.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const TEMPLATES = ['plugin', 'theme', 'app', 'app-pages', 'app-vite', 'app-docs', 'app-site'];
// Templates built by Vite from the app-vite base and an adapter; app-docs and app-site add their own folder over Preact's.
const VITE = new Set(['app-vite', 'app-docs', 'app-site']);
// Content templates: Preact only, their pages in content/ (MDX), and a static web export (`npm run build:web`).
const CONTENT = new Set(['app-docs', 'app-site']);
// app-vite: the framework adapters (templates/app-vite/adapters/<name>). Adding one is adding a folder.
const FRAMEWORKS = existsSync(join(here, 'templates/app-vite/adapters')) ? readdirSync(join(here, 'templates/app-vite/adapters')) : [];
// app-vite layers, the same shape as adapters: a folder under styles/ (a CSS framework) or design-systems/ (components and
// tokens) holding layer.json ({ name, description, frameworks?, cssImports? }), files/ (copied over the project) and
// frameworks/<adapter>/ (copied over it for that adapter only). `--style` / `--design-system` take a folder name or a path.
// app-vite's data layer (templates/app-vite/data/<kind>, `--data`): what the starter keeps its data in. files/ is copied
// always, frameworks/<adapter>/ for that adapter, and starters/<design system or none>/ holds the first screen.
const DATA = ['db', 'notes'];
const LAYER_KINDS = { style: 'styles', designSystem: 'design-systems' };
const layersOf = (kind) => {
  const dir = join(here, 'templates/app-vite', LAYER_KINDS[kind]);
  return existsSync(dir) ? readdirSync(dir).filter((n) => existsSync(join(dir, n, 'layer.json'))) : [];
};
function findLayer(kind, value, framework) {
  const flag = kind === 'style' ? '--style' : '--design-system';
  const dir = layersOf(kind).includes(value) ? join(here, 'templates/app-vite', LAYER_KINDS[kind], value) : resolve(value);
  if (!existsSync(join(dir, 'layer.json'))) fail(`${flag} must be one of ${['none', ...layersOf(kind)].join(', ')} or a folder holding layer.json (got "${value}").`);
  const meta = JSON.parse(readFileSync(join(dir, 'layer.json'), 'utf8'));
  if (meta.frameworks && !meta.frameworks.includes(framework)) fail(`${flag} ${meta.name ?? value} supports ${meta.frameworks.join(', ')}, not ${framework}.`);
  return { dir, meta };
}
// The vault app id rule (apps-runtime's APP_ID), used for every template: lowercase letters, digits and hyphens.
const ID = /^[a-z][a-z0-9-]{1,40}$/;
// --submit <dir>: its own flags, none of the scaffolding ones.
function parseSubmit(argv) {
  const out = { dir: null, given: {}, yes: false };
  for (let i = 0; i < argv.length; i++) {
    // --yes: open the pull request with gh without asking.
    if (argv[i] === '--yes' || argv[i] === '-y') {
      out.yes = true;
      continue;
    }
    const m = /^--(submit|repo|category|author|screenshot)(?:=(.*))?$/s.exec(argv[i]);
    if (!m) {
      if (argv[i] === '-h' || argv[i] === '--help') return null;
      if (argv[i].startsWith('-') || out.dir) fail(`${argv[i].startsWith('-') ? `unknown option ${argv[i]}` : 'one directory only'}.\n${USAGE}`);
      out.dir = argv[i];
      continue;
    }
    const value = m[2] ?? (argv[i + 1]?.startsWith('--') ? undefined : argv[++i]);
    if (m[1] === 'submit') {
      if (value) out.dir = value;
    } else if (m[1] === 'screenshot') {
      // An empty link removes a listed entry's screenshots.
      if (value === undefined) fail(`--screenshot needs a value.\n${USAGE}`);
      out.given.screenshots = [...(out.given.screenshots ?? []), ...(value ? [value] : [])];
    } else {
      if (!value) fail(`--${m[1]} needs a value.\n${USAGE}`);
      out.given[m[1]] = value;
    }
  }
  if (!out.dir) fail(`--submit needs the project's folder.\n${USAGE}`);
  return out;
}

// The name is a folder name for themes and apps, so no slash and no leading dot; and no control characters or line
// separators (U+2028, U+2029). Quotes, backslashes and the like are fine: each place a name lands escapes it.
const BAD_NAME = /[/\u0000-\u001f\u007f\u2028\u2029]|^\./;
const USAGE = 'Usage: node packages/create-helenite/bin.mjs <dir> --template plugin|theme|app|app-pages|app-vite|app-docs|app-site [--name "My thing"] [--id my-thing] [--description "What it does"] [--framework preact] [--style none|tailwind] [--design-system none|modern] [--data db|notes] [--artifact] [--packages local|npm] [--packages-version X.Y.Z] | --adopt <old-project-dir> [--dry-run] | --submit <dir> [--repo owner/name] [--category "Productivity"] [--author "Name"] [--screenshot https://…]… [--yes]\nCreate an app in the project\'s app folder: <vault>/Apps/<Name>. Its build writes into build/ there.';

function fail(message) {
  console.error(`create-helenite: ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const out = { dir: null, template: null, name: null, id: null, framework: 'preact', adopt: null, dryRun: false, style: 'none', designSystem: 'none', data: null, description: null, list: false, artifact: false, packagesVersion: null, packages: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') {
      console.log(USAGE);
      process.exit(0);
    }
    if (a === '--list') {
      out.list = true;
      continue;
    }
    // app-vite: a second build of the same screens as one page, for a Claude artifact.
    if (a === '--artifact') {
      out.artifact = true;
      continue;
    }
    if (a === '--dry-run') {
      out.dryRun = true;
      continue;
    }
    if (a === '--app-dir' || a.startsWith('--app-dir=')) fail("--app-dir is gone: create it in the app's own folder (<project>/Apps/<Name>); its build writes into build/ there.");
    const m = /^--(template|name|id|description|framework|adopt|style|design-system|data|packages-version|packages)(?:=(.*))?$/.exec(a);
    if (m) {
      const value = m[2] ?? argv[++i];
      if (value === undefined || value === '') fail(`--${m[1]} needs a value.\n${USAGE}`);
      out[{ 'design-system': 'designSystem', 'packages-version': 'packagesVersion' }[m[1]] ?? m[1]] = value;
    } else if (a.startsWith('-')) fail(`unknown option ${a}.\n${USAGE}`);
    else if (out.dir) fail(`one directory only (got ${out.dir} and ${a}).\n${USAGE}`);
    else out.dir = a;
  }
  if (out.list) {
    const row = (kind) => layersOf(kind).map((n) => `${n}: ${JSON.parse(readFileSync(join(here, 'templates/app-vite', LAYER_KINDS[kind], n, 'layer.json'), 'utf8')).description ?? ''}`);
    console.log(['frameworks:', ...FRAMEWORKS.map((f) => `  ${f}`), 'styles (CSS frameworks):', '  none: plain CSS over the theme variables', ...row('style').map((r) => `  ${r}`), 'design systems:', '  none: no component set', ...row('designSystem').map((r) => `  ${r}`), 'data (what the starter keeps its data in):', '  db: a database of its own, with a first migration (default)', '  notes: the project\'s notes'].join('\n'));
    process.exit(0);
  }
  if (out.adopt) return out;
  if (out.dryRun) fail(`--dry-run is for --adopt.\n${USAGE}`);
  if (!out.dir) fail(`name the directory to create.\n${USAGE}`);
  if (!TEMPLATES.includes(out.template)) fail(`--template must be one of ${TEMPLATES.join(', ')}.\n${USAGE}`);
  if (CONTENT.has(out.template) && out.framework !== 'preact') fail(`--template ${out.template} is built with Preact (got --framework ${out.framework}).\n${USAGE}`);
  if (out.template !== 'app-vite' && (out.style !== 'none' || out.designSystem !== 'none')) fail(`--style and --design-system are for --template app-vite.\n${USAGE}`);
  if (out.data !== null && out.template !== 'app-vite') fail(`--data is for --template app-vite.\n${USAGE}`);
  if (out.template === 'app-vite') out.data ??= 'db';
  if (out.data !== null && !DATA.includes(out.data)) fail(`--data must be one of ${DATA.join(', ')} (got "${out.data}").\n${USAGE}`);
  if (out.artifact && (out.template !== 'app-vite' || out.framework !== 'preact' || out.data !== 'db')) fail(`--artifact is for --template app-vite with Preact and --data db.\n${USAGE}`);
  if (!FRAMEWORKS.includes(out.framework)) fail(`--framework must be one of ${FRAMEWORKS.join(', ')}.\n${USAGE}`);
  if (out.template === 'app-vite') for (const [kind, v] of [['style', out.style], ['designSystem', out.designSystem]]) if (v !== 'none') findLayer(kind, v, out.framework); // fail before anything is written
  return out;
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
// What the project says it is (its manifest, or a theme's README) unless --description says otherwise.
const DESCRIPTIONS = {
  plugin: 'A Helenite plugin: a command, a ribbon icon that opens a form, and a settings tab.',
  theme: 'A Helenite theme.',
  app: 'A starter Helenite app: a card with a table, a button and a notice.',
  'app-pages': 'A starter multi-page Helenite app: a nav bar and two pages (Home, About) that link to each other.',
  'app-vite': 'A starter app built with Vite: a list you can add to, kept in its own database.',
  'app-vite-notes': 'A starter app built with Vite: it lists the notes it is allowed to read.',
  'app-docs': 'A docs site: pages written in Mintlify\'s format (docs.json and .mdx), drawn with Helenite\'s design-system parts.',
  'app-site': 'A website: pages of sections (a hero, features, questions, a call to action) written in .mdx, drawn with Helenite\'s design-system parts.',
};
// What app.md says about an app that is also a Claude artifact.
const ARTIFACT_NOTES = `## The Claude artifact

The same screens are also a Claude artifact. \`npm run build:artifact\` writes \`artifact/index.html\`, one page, which your agent publishes with the \`db\` capability. \`src/artifact-link.js\` holds the artifact's address, its slug and the date its data was last brought over.

- What is entered lives in the artifact. Once it is published, the app here is a copy and saves nothing.
- To bring data over, your agent reads the artifact's collections, replaces the app's rows with them and sets \`dataFrom\`.
- Each file of \`src/data/\` that the screens import has a twin in \`src/data-artifact/\`, with the same functions over documents.
- After a change, build both and republish the same artifact.
`;
const titleOf = (id) => id.split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

function names(args) {
  const id = args.id ?? slug(args.name ?? basename(resolve(args.dir)));
  // A theme has no id (its folder and manifest carry the name), so a name that makes none, such as "80s", is fine there.
  if (args.template !== 'theme' && !ID.test(id)) fail(`"${id}" is not a valid id: use 2 to 41 lowercase letters, digits and hyphens, starting with a letter (--id my-thing).`);
  if (args.template === 'plugin' && id.startsWith('core-')) fail(`"${id}" starts with core-, which Helenite keeps for its built-in plugins.`);
  const name = (args.name ?? titleOf(id)).trim();
  if (!name || BAD_NAME.test(name)) fail(`${JSON.stringify(name)} is not a valid name: leave out slashes, line breaks and control characters, and do not start it with a dot.`);
  return { id, name };
}

function ensureEmpty(dir) {
  if (!existsSync(dir)) return;
  if (!statSync(dir).isDirectory()) fail(`${dir} exists and is not a directory.`);
  if (readdirSync(dir).length) fail(`${dir} is not empty. Pick a new directory; create-helenite never overwrites files.`);
}

/** Every file under `dir`, recursively. */
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
}

const argv = process.argv.slice(2);
const submitting = argv.some((a) => a === '--submit' || a.startsWith('--submit=')) ? parseSubmit(argv) : null;
if (submitting) {
  try {
    // Loaded here alone: the copy inside the Helenite app may come without it, and scaffolding must still work there.
    const { submit } = await import('./submit.mjs');
    process.exit(await submit(submitting.dir, submitting.given, { yes: submitting.yes }));
  } catch (e) {
    fail(e.message);
  }
}
const args = parseArgs(argv);
if (args.adopt) {
  try {
    console.log(adopt(args.adopt, { dryRun: args.dryRun }).join('\n'));
  } catch (e) {
    fail(e.message);
  }
  process.exit(0);
}
const { id, name } = names(args);
const dest = resolve(args.dir);
ensureEmpty(dest);

// Placeholders: {{name}} is for prose (Markdown, comments that end at the line); the others escape it for where it lands.
const vars = {
  id,
  name,
  nameJs: JSON.stringify(name), // a JS/TS string literal, quotes included
  nameJson: JSON.stringify(name), // a JSON string, quotes included
  nameYaml: JSON.stringify(name), // a YAML double-quoted scalar (JSON's escapes are YAML's), quotes included
  nameCss: name.replaceAll('*/', '* /'), // inside a CSS /* comment */
};
// One line, however it was typed.
const description = args.description?.replace(/\s+/g, ' ').trim() || DESCRIPTIONS[args.data === 'notes' ? 'app-vite-notes' : args.template];
Object.assign(vars, { description, descriptionJson: JSON.stringify(description), descriptionYaml: JSON.stringify(description) });
const extra = {};
// The @helenite packages a Vite app or a plugin depends on: `file:` links to the ones shipped here (--packages local), or by version from npm (--packages npm, where `npm update` takes a newer one). Templates with
// no build step (app, app-pages) get the kit bundled as ui-kit.js instead: an app frame cannot resolve package names.
const deps = {};
// `local` (the default until they are on npm, HELENITE-558): `file:` links to the packages that ship with this
// create-helenite, so `npm install` needs no registry. A release's tarballs are copied into the project
// (helenite-packages/), so it keeps building wherever the vault goes; a checkout's package folders are linked in place.
const source = args.packages ?? (args.packagesVersion ? 'npm' : DEFAULT_PACKAGES_SOURCE);
if (source !== 'local' && source !== 'npm') fail(`--packages must be local or npm (got "${source}").`);
const needs = args.template === 'plugin' ? ['types'] : VITE.has(args.template) ? ['ui', ...(CONTENT.has(args.template) || args.artifact ? ['ui-kit'] : [])] : [];
const local = needs.length && source === 'local' ? localPackages() : null;
// Asked for by name, local packages must be here; by default a copy without them (packed with npm pack) uses npm.
if (needs.length && args.packages === 'local' && !local) fail('no local @helenite packages here (no vendor/packages/ and no helenite-extras checkout). Pass --packages npm.');
const spec = {};
if (local) {
  for (const n of needs) spec[n] = local.packed ? `file:./helenite-packages/${n}.tgz` : `file:${local.files[n]}`;
} else if (needs.length) {
  let range = null;
  try {
    range = `^${packagesVersion(args.packagesVersion ?? undefined)}`;
  } catch (e) {
    fail(e.message);
  }
  for (const n of needs) spec[n] = range;
}
if (args.template === 'plugin') {
  // The plugin manifest's minAppVersion range: the Helenite version the types describe.
  vars.helenite = `^${heleniteVersion(heleniteTypes())}`;
  deps.devDependencies = { '@helenite/types': spec.types };
}
if (VITE.has(args.template)) deps.dependencies = Object.fromEntries(needs.map((n) => [`@helenite/${n}`, spec[n]]));
// A release's tarballs, copied in beside package.json (the `file:./helenite-packages/…` links above).
if (local?.packed) for (const n of needs) extra[`helenite-packages/${n}.tgz`] = { copyFrom: local.files[n] };
if (args.template === 'app' || args.template === 'app-pages') extra['ui-kit.js'] = await uiKitBundle();
if (args.template === 'app-pages') Object.assign(extra, pagesShell());
if (CONTENT.has(args.template)) {
  // The web export's stylesheet: the frame's base, the design system and the base theme, light or dark by the visitor's system.
  extra['src/web/helenite.css'] = webStyles();
}
if (args.artifact) extra['src/web/helenite.css'] = webStyles();

mkdirSync(dest, { recursive: true });
if (VITE.has(args.template)) {
  // The shared base, then the chosen adapter over it; their package.json files merge (the adapter adds its dependencies).
  const adapter = join(here, 'templates/app-vite/adapters', args.framework);
  cpSync(join(here, 'templates/app-vite/base'), dest, { recursive: true });
  cpSync(adapter, dest, { recursive: true, filter: (src) => basename(src) !== 'package.json' });
  const pkgFile = join(dest, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgFile, 'utf8'));
  Object.assign(pkg, JSON.parse(readFileSync(join(adapter, 'package.json'), 'utf8')));
  /** Copies a layer's folder over the project; its package.json merges in. */
  const over = (from) => {
    if (!existsSync(from)) return;
    const own = join(from, 'package.json');
    cpSync(from, dest, { recursive: true, filter: (src) => src !== own });
    const add = existsSync(own) ? JSON.parse(readFileSync(own, 'utf8')) : {};
    for (const k of Object.keys(add)) pkg[k] = typeof add[k] === 'object' ? { ...pkg[k], ...add[k] } : add[k];
  };
  // What the app keeps its data in, and the first screen that shows it, drawn with the design system when it has a starter for that.
  if (args.data) {
    const data = join(here, 'templates/app-vite/data', args.data);
    const starter = layersOf('designSystem').includes(args.designSystem) && existsSync(join(data, 'starters', args.designSystem)) ? args.designSystem : 'none';
    for (const sub of ['files', `frameworks/${args.framework}`, `starters/${starter}/files`, `starters/${starter}/${args.framework}`]) over(join(data, sub));
  }
  // Layers over that: the CSS framework, then the design system (one passed by path may replace App/main with a starter of its own).
  // Each layer's package.json dependencies merge in; its cssImports become @import lines at the top of src/style.css.
  const imports = [];
  for (const [kind, value] of [['style', args.style], ['designSystem', args.designSystem]]) {
    if (value === 'none') continue;
    const { dir, meta } = findLayer(kind, value, args.framework);
    for (const sub of [join(dir, 'files'), join(dir, 'frameworks', args.framework)]) over(sub);
    imports.push(...(meta.cssImports ?? []));
  }
  // --artifact: the second build and its own entry and store, over the adapter's main file. The web shim is the one
  // templates/web keeps.
  if (args.artifact) {
    over(join(here, 'templates/app-vite/artifact/files'));
    mkdirSync(join(dest, 'src/web'), { recursive: true });
    cpSync(join(here, 'templates/web/src/web/web.js'), join(dest, 'src/web/web.js'));
    writeFileSync(join(dest, 'gitignore'), `${readFileSync(join(dest, 'gitignore'), 'utf8').trimEnd()}\nartifact/\n`);
    writeFileSync(join(dest, 'app.md'), `${readFileSync(join(dest, 'app.md'), 'utf8').trimEnd()}\n\n${ARTIFACT_NOTES}`);
  }
  // app-docs: the docs renderer, its Vite plugin and sample pages over the Preact adapter. Its package.json adds the
  // MDX build and its scripts.
  // app-site: the site renderer, its Vite plugin and two sample pages, plus the MDX build and the Part glue it shares
  // with app-docs (one source, in templates/app-docs, copied).
  if (CONTENT.has(args.template)) {
    const own = join(here, 'templates', args.template);
    over(own);
    if (args.template === 'app-site') {
      const docs = join(here, 'templates/app-docs');
      for (const [from, to] of [['vite.mdx.mjs', 'vite.mdx.mjs'], ['src/docs/Part.jsx', 'src/site/Part.jsx'], ['src/docs/scroll.js', 'src/site/scroll.js']]) cpSync(join(docs, from), join(dest, to));
    }
    // The static web export (npm run build:web): its script and the browser shim, one source in templates/web.
    cpSync(join(here, 'templates/web'), dest, { recursive: true });
    // Anchored: the export folder only, never src/web (the web shim, part of the source).
    writeFileSync(join(dest, 'gitignore'), `${readFileSync(join(dest, 'gitignore'), 'utf8').trimEnd()}\n/web/\n`);
  }
  writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`);
  if (imports.length) {
    const css = join(dest, 'src/style.css');
    writeFileSync(css, `${imports.map((i) => `@import "./${i}";`).join('\n')}\n${readFileSync(css, 'utf8')}`);
  }
  // Record the stack in app.md so the Apps panel can show what the app is built with.
  const stackLine = `stack: { framework: ${args.framework}, style: ${args.style}, designSystem: ${args.designSystem} }`;
  const manifestFile = join(dest, 'app.md');
  writeFileSync(manifestFile, readFileSync(manifestFile, 'utf8').replace(/^(description:.*)$/m, `$1\n${stackLine}`));
}
else cpSync(join(here, 'templates', args.template), dest, { recursive: true });
for (const file of files(dest)) {
  const text = readFileSync(file, 'utf8');
  const filled = text.replace(/\{\{(id|name|nameJs|nameJson|nameYaml|nameCss|description|descriptionJson|descriptionYaml|helenite)\}\}/g, (_, k) => vars[k] ?? fail(`template ${relative(dest, file)} uses {{${k}}}, which ${args.template} does not set`));
  if (filled !== text) writeFileSync(file, filled);
}
// npm pack leaves out files named .gitignore, so the templates carry it as `gitignore`.
if (existsSync(join(dest, 'gitignore'))) renameSync(join(dest, 'gitignore'), join(dest, '.gitignore'));
for (const [rel, text] of Object.entries(extra)) {
  mkdirSync(dirname(join(dest, rel)), { recursive: true });
  if (typeof text === 'string') writeFileSync(join(dest, rel), text);
  else cpSync(text.copyFrom, join(dest, rel));
}

// A project that is built gets the code rules (rules/code-rules.json, the one definition, from this checkout or vendor/) and
// the checker, so `npm run check:size` holds the new project to the same limit as Helenite's own code. A theme or an app
// with no build step has a package.json for `npm run submit` alone.
if (existsSync(join(dest, 'package.json')) && JSON.parse(readFileSync(join(dest, 'package.json'), 'utf8')).scripts?.build) {
  for (const rel of CODE_RULES) {
    mkdirSync(dirname(join(dest, rel)), { recursive: true });
    cpSync(codeRulesFile(rel), join(dest, rel));
  }
  const pkgFile = join(dest, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgFile, 'utf8'));
  pkg.scripts = { ...pkg.scripts, 'check:size': 'node scripts/check-file-size.mjs src' };
  for (const [k, add] of Object.entries(deps)) pkg[k] = Object.fromEntries(Object.entries({ ...pkg[k], ...add }).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`);
  // The agent building it reads the same build rules as Helenite's own code (rules/build-rules.md, copied above).
  if (!existsSync(join(dest, 'CLAUDE.md'))) writeFileSync(join(dest, 'CLAUDE.md'), claudeMd(name));
}

const rel = relative(process.cwd(), dest);
const shown = rel && !rel.startsWith('..') ? rel : dest;
// Written straight where Helenite loads it from (a vault's Apps folder, a themes folder): there is nothing to copy.
const into = basename(dirname(dest));
// Vite apps live in the vault's app folder: their source stays there and the build writes into build/.
const viteNext = () => [
  `  cd ${shown} && npm install && npm run build   # writes build/view.js and build/view.css`,
  `  Or ask Helenite to build it (app_reload, or Reload on the app): it installs and builds. ${args.data === 'db' ? 'Open' : 'Approve its permissions and open'} it with "Apps: Open app…".`,
  local ? '  The @helenite packages come from this Helenite (helenite-packages/ or its extras), not npm: scaffold again with a newer Helenite to take a newer design system.' : `  npm update @helenite/ui${CONTENT.has(args.template) ? ' @helenite/ui-kit' : ''}   # takes a newer design system`,
  ...(into === 'Apps' ? [] : [`  Helenite only loads it from <vault>/Apps/${name}: this folder is not named Apps/, so create it there (or move it).`]),
];
const next = into === 'Apps' && (args.template === 'app' || args.template === 'app-pages') ? [
  '  Approve its permissions and open it with the command "Apps: Open app…".',
] : into === 'themes' && args.template === 'theme' ? [
  `  Pick "${name}" in Settings, Appearance, under Themes.`,
] : {
  plugin: [
    `  cd ${shown}`,
    '  npm install',
    '  npm run build      # writes dist/main.js and dist/manifest.json',
    '  npm test',
    local ? '  (@helenite/types comes from this Helenite, not npm.)' : '  npm update @helenite/types   # takes newer Helenite types',
    '',
    `Then copy dist/ into ~/.helenite/plugins/${id}/ (all projects) or <project>/.helenite/plugins/${id}/,`,
    'restart Helenite and turn the plugin on in Settings, Community plugins.',
  ],
  theme: [
    `  Copy ${shown}/ to ~/.helenite/themes/${name}/ (all projects) or <project>/.helenite/themes/${name}/,`,
    `  then pick "${name}" in Settings, Appearance.`,
  ],
  app: [
    `  Copy ${shown}/ to <vault>/Apps/${name}/, approve its permissions,`,
    '  and open it with the command "Apps: Open app…".',
  ],
  'app-vite': [
    ...viteNext(),
    ...(args.artifact ? ['  npm run build:artifact writes artifact/index.html, one page to publish as a Claude artifact (with the db capability).', '  Keep src/data-artifact/ in step with src/data/, and the address in src/artifact-link.js.'] : []),
    ...(args.data === 'db' ? ['  Its data is in a database of its own: tables in migrations/, SQL in src/data/. npm run check:db tries both.'] : []),
    '  Edit src/, and Helenite reloads the open app when build/ changes (npm run watch rebuilds on save).',
  ],
  'app-docs': [
    ...viteNext(),
    '  Write pages in content/ (docs.json and .mdx); npm run dev rebuilds on every save and Helenite reloads the app.',
    '  npm run build:web writes the same pages as a static website into web/ (not into the project), for any static host.',
  ],
  'app-site': [
    ...viteNext(),
    '  Write pages in content/ (site.json and .mdx); npm run dev rebuilds on every save and Helenite reloads the app.',
    '  npm run build:web writes the site as static HTML into web/ (not into the project), for any static host.',
  ],
  'app-pages': [
    `  Copy ${shown}/ to <vault>/Apps/${name}/, approve its permissions,`,
    '  and open it with the command "Apps: Open app…". Add pages under pages/ and list them in view.js.',
  ],
}[args.template];
console.log(`Created ${args.template} "${name}"${args.template === 'theme' ? '' : ` (${id})`} in ${shown}\n\nNext:\n${next.join('\n')}\n\nGuide: docs/dev/getting-started.md`);
