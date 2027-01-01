// What a template needs from Helenite besides its own files: the `helenite` module's types (plugin) and a bundle of
// @helenite/ui-kit (app), plus the multi-page shell (app-pages). In a helenite-extras checkout both are built fresh from the sources. A packed copy (`pnpm pack`
// runs vendor.mjs first) has no sources beside it, so it reads the copies vendor.mjs saved in vendor/.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../..');
const inRepo = existsSync(join(repoRoot, 'packages/types/build.mjs')) && existsSync(join(repoRoot, 'packages/ui-kit/src/index.ts'));
export const vendorDir = join(here, 'vendor');
export const extrasRoot = repoRoot;

/**
 * The code rules (the one definition) and their checker, and the build rules an agent follows (rules/build-rules.md,
 * which the project's CLAUDE.md loads), copied into every new project with a package.json.
 */
export const CODE_RULES = ['rules/code-rules.json', 'scripts/check-file-size.mjs', 'rules/build-rules.md'];
/** The CLAUDE.md a new project gets: it loads the build rules, so an agent building it follows the same rules as Helenite's own code. */
export const claudeMd = (name) => `# ${name}\n\n@rules/build-rules.md\n`;

/** Where a code-rules file is read from: this checkout, or the copy vendor.mjs saved (a packed or packaged copy has no checkout). */
export function codeRulesFile(rel) {
  const own = join(repoRoot, rel);
  if (existsSync(own)) return own;
  const saved = join(vendorDir, rel);
  if (!existsSync(saved)) throw new Error(`${rel} is missing. Run create-helenite from a helenite-extras checkout (or extras/ in the app), or pack it with pnpm pack (which writes vendor/).`);
  return saved;
}

function vendored(name) {
  const file = join(vendorDir, name);
  if (!existsSync(file)) throw new Error(`${file} is missing. Run create-helenite from a helenite-extras checkout (or extras/ in the app), or pack it with pnpm pack (which writes vendor/).`);
  return readFileSync(file, 'utf8');
}

/** The text of `helenite.d.ts` (`declare module 'helenite'`), the types of `@helenite/types`. */
export function heleniteTypes() {
  if (!inRepo) return vendored('helenite.d.ts');
  try {
    execFileSync(process.execPath, [join(repoRoot, 'packages/types/build.mjs')], { stdio: 'pipe' });
  } catch (e) {
    throw new Error(`could not build @helenite/types:\n${e.stdout ?? ''}${e.stderr ?? ''}`);
  }
  return readFileSync(join(repoRoot, 'packages/types/helenite.d.ts'), 'utf8');
}

/** The Helenite version the types describe, e.g. "0.1.0" (a plugin's manifest asks for `^` that). */
export function heleniteVersion(types) {
  const m = /HELENITE_VERSION = "(\d+\.\d+\.\d+)"/.exec(types);
  if (!m) throw new Error('helenite.d.ts does not declare HELENITE_VERSION');
  return m[1];
}

/** `@helenite/ui-kit` as one ES module, for an app to import as ./ui-kit.js (an app frame cannot resolve package names). */
export async function uiKitBundle() {
  if (!inRepo) return vendored('ui-kit.js');
  const { build } = await import('esbuild');
  const { version } = JSON.parse(readFileSync(join(repoRoot, 'packages/ui-kit/package.json'), 'utf8'));
  const out = await build({
    entryPoints: [join(repoRoot, 'packages/ui-kit/src/index.ts')],
    // The bundle names each source file in a comment: relative to this repository, wherever the build runs from.
    absWorkingDir: repoRoot,
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'chrome140',
    write: false,
    logLevel: 'warning',
  });
  return `// @helenite/ui-kit ${version}, bundled by create-helenite for an app with no build step. Do not edit; to update it, scaffold a new app and copy its ui-kit.js (or move the app to --template app-vite, which depends on the package).\n${out.outputFiles[0].text}`;
}

/** packages/registry as one module, for `--submit` in a copy of create-helenite that has no checkout beside it. */
export async function registryBundle() {
  if (!inRepo) return vendored('registry.mjs');
  const { build } = await import('esbuild');
  const out = await build({
    entryPoints: [join(repoRoot, 'packages/registry/src/index.js')],
    absWorkingDir: repoRoot,
    bundle: true,
    format: 'esm',
    // The yaml package's browser build is ES modules, so the bundle needs no require().
    platform: 'browser',
    target: 'node22',
    write: false,
    logLevel: 'warning',
  });
  return `// packages/registry from helenite-extras, bundled by create-helenite for --submit. Do not edit.\n${out.outputFiles[0].text}`;
}

/**
 * `scripts/design-check.mjs` with Plugin Studio's check module as one script that needs nothing beside it, so a copy of
 * create-helenite away from this repository (the one Helenite ships) can check a project against the design system.
 */
export async function designCheckBundle() {
  if (!inRepo) return vendored('scripts/design-check.mjs');
  const { build } = await import('esbuild');
  const out = await build({
    entryPoints: [join(repoRoot, 'scripts/design-check.mjs')],
    absWorkingDir: repoRoot,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    write: false,
    logLevel: 'warning',
  });
  return out.outputFiles[0].text;
}

/**
 * The version of the @helenite packages a new project depends on (`^` it): `--packages-version` when given, else the
 * one the same release publishes (vendor/packages.json, which vendor.mjs writes: a packed or staged copy has it), else
 * the latest on npm. Fails with the way forward when none is found (no vendor file and no network).
 */
export function packagesVersion(flag) {
  const ok = (v) => typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v);
  if (flag !== undefined && flag !== null) {
    if (!ok(flag)) throw new Error(`--packages-version must be a version such as 0.2.160 (got "${flag}").`);
    return flag;
  }
  const file = join(vendorDir, 'packages.json');
  if (existsSync(file)) {
    const { version } = JSON.parse(readFileSync(file, 'utf8'));
    if (ok(version)) return version;
  }
  try {
    const v = execFileSync('npm', ['view', '@helenite/ui-kit', 'version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30_000 }).trim();
    if (ok(v)) return v;
  } catch {
    // no network, or not published: the message below says what to do
  }
  throw new Error('could not find the @helenite packages\' version (no vendor/packages.json, and `npm view @helenite/ui-kit version` failed). Pass --packages-version X.Y.Z.');
}

/** The @helenite packages a new project can depend on. */
export const PACKAGES = ['types', 'ui', 'ui-kit'];
/**
 * Where a new project takes the @helenite packages from when `--packages` is not given. `npm`: they are published
 * there on every release (HELENITE-558), so a new project asks for `^` the release's version and `npm update` takes newer
 * ones. `--packages local` still links the copies shipped here, for working offline or on unreleased packages.
 */
export const DEFAULT_PACKAGES_SOURCE = 'npm';

/**
 * The @helenite packages that ship with this create-helenite, for `--packages local`: the tarballs a release packs into
 * vendor/packages/ (scripts/release-packages.mjs --vendor; Helenite bundles them with its extras), else the package
 * folders of a helenite-extras checkout. Null when neither is here.
 */
export function localPackages() {
  const packed = join(vendorDir, 'packages');
  if (PACKAGES.every((n) => existsSync(join(packed, `${n}.tgz`)))) {
    return { packed: true, files: Object.fromEntries(PACKAGES.map((n) => [n, join(packed, `${n}.tgz`)])) };
  }
  if (inRepo && PACKAGES.every((n) => existsSync(join(repoRoot, 'packages', n, 'package.json')))) {
    return { packed: false, files: Object.fromEntries(PACKAGES.map((n) => [n, join(repoRoot, 'packages', n)])) };
  }
  return null;
}

/** The multi-page shell of `--template app-pages`: router.js and shell.js, copied from templates/movie-tv/Apps/Media so the Media app stays the one source. */
export function pagesShell() {
  if (!inRepo) return { 'router.js': vendored('pages-router.js'), 'shell.js': vendored('pages-shell.js') };
  const media = join(repoRoot, 'templates/movie-tv/Apps/Media');
  return { 'router.js': readFileSync(join(media, 'router.js'), 'utf8'), 'shell.js': readFileSync(join(media, 'shell.js'), 'utf8') };
}

/**
 * Body and element styles of the web export, modelled on the app frame's own base (apps-runtime's app-base.css, which
 * lives in the Helenite app, not here): what a frame gets from the host before the app's view.css.
 */
const WEB_BASE = `/* The web export's page: what an app frame gets from Helenite before the app's own view.css. */
html, body { margin: 0; padding: 0; }
body { background: var(--background-primary); color: var(--text-normal); font-family: var(--font-interface); font-size: var(--font-text-size, 15px); -webkit-font-smoothing: antialiased; }
#app { min-height: 100vh; padding: 0 var(--size-4-4); box-sizing: border-box; }
/* The strip for no connection (web-shim/strip.js) has room of its own: while it is there, the app scrolls below it. */
#helenite-strip { flex: none; margin: 0; }
body:has(> #helenite-strip) { display: flex; flex-direction: column; height: 100vh; height: 100dvh; overflow: hidden; }
body:has(> #helenite-strip) > #app { flex: 1; min-height: 0; overflow: auto; }
a { color: var(--text-accent); text-decoration: none; cursor: pointer; }
a:hover { text-decoration: underline; }
a.hel-button, a.hel-tab { text-decoration: none; }
button { font: inherit; font-size: var(--font-ui-small); color: var(--text-normal); background: var(--interactive-normal); border: 0; box-shadow: var(--input-shadow, 0 0 0 1px var(--background-modifier-border)); border-radius: var(--button-radius, 6px); padding: 4px 12px; cursor: pointer; line-height: 1.4; }
button:where(:hover:not(:disabled)) { background: var(--interactive-hover); }
button:disabled { opacity: 0.5; cursor: default; }
input:focus, select:focus, button:focus-visible, a:focus-visible { outline: 2px solid var(--interactive-accent); outline-offset: -1px; }
/* An icon with no size of its own from its part (a search result's) is the size the app shell gives one. */
.svg-icon { width: var(--icon-size); height: var(--icon-size); stroke-width: var(--icon-stroke); }
table { border-collapse: collapse; }
th, td { padding: 4px 8px; text-align: left; border-bottom: 1px solid var(--background-modifier-border); }
.menu { position: fixed; z-index: 50; }
.web-notice { position: fixed; inset-inline-end: var(--size-4-4); inset-block-end: var(--size-4-4); z-index: 60; padding: var(--size-4-2) var(--size-4-3); border-radius: var(--radius-m); background: var(--background-secondary); color: var(--text-normal); box-shadow: var(--shadow-l); font-size: var(--font-ui-small); }
`;

/** The `{ ... }` block that opens at `at` (the index of its `{`), braces included. */
const blockAt = (css, at) => {
  let depth = 0;
  for (let i = at; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(at, i + 1);
  }
  throw new Error('unbalanced CSS');
};

/** The base theme's colours for a page with no Helenite around it: light by default, dark by the visitor's setting. */
export function webColours(css) {
  let out = css.replace(/\.theme-light,\s*\.theme-dark\s*\{/g, 'body {').replace(/\.theme-light\s*\{/g, 'body {');
  let at;
  while ((at = out.search(/\.theme-dark\s*\{/)) >= 0) {
    const open = out.indexOf('{', at);
    const block = blockAt(out, open);
    out = `${out.slice(0, at)}@media (prefers-color-scheme: dark) {\n  body ${block}\n}${out.slice(open + block.length)}`;
  }
  return out;
}

/**
 * `helenite.css` of a content app's web export (app-docs, app-site): the Inter face, the base theme's variables and
 * colours (light and dark by `prefers-color-scheme`, here only), the design system's CSS, the menu, and the page base.
 */
export function webStyles() {
  if (!inRepo) return vendored('helenite.css');
  const dir = join(repoRoot, 'packages/base-theme/css');
  const read = (f) => readFileSync(join(dir, f), 'utf8');
  const ds = readdirSync(dir).sort().filter((f) => /^06[a-z]?-design-system.*\.css$/.test(f)).map(read);
  // Whole rules from the app shell's CSS that a page needs: the menu, the dialog box (ui-kit's frameDialog), buttons
  // (their base look comes from the shell, as in Helenite) and icon buttons. A rule is taken from its selector to its
  // closing brace, however many lines it spans.
  const rules = (css, selector) => {
    const out = [];
    for (const m of css.matchAll(/^([^\n{}@/][^{}]*)\{/gm)) if (selector.test(m[1].trim())) out.push(`${m[1].trim()} ${blockAt(css, m.index + m[0].length - 1)}`);
    return out.join('\n');
  };
  const shell = rules(read('05-overlays-and-controls.css'), /^(?:\.menu|button)[\s.:{-]|^\.modal(?:-|$)/) + '\n' + rules(read('03-shell-and-trees.css'), /^\.clickable-icon/);
  return [
    // The first words mark it as output, so the design-system check and the 500-line rule pass over it.
    "/* Generated by create-helenite: helenite.css, Helenite's design system for the web export. Do not edit; scaffold a new app for a newer copy. */",
    read('00-inter.css'), read('01-variables.css'), webColours(read('02-colors.css')), WEB_BASE, shell, ...ds,
  ].join('\n');
}
