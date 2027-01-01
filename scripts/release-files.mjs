// What a release is made of. Built output is not in git: CI builds it (`pnpm build:release`), adds it to the release
// tag's commit (so the app's plugin browser can read it at the tag) and packs it with the rest into the release artifact
// (a built copy of the repository, with its checksum).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** What a walk of a build-output folder leaves out. */
const SKIP = new Set(['node_modules', '.DS_Store', '.git', '.helenite', '.obsidian', 'out', 'test']);

/** Every file under `dir` (relative to `root`), with SKIP and dotfiles left out. */
export function walk(root, dir) {
  const abs = join(root, dir);
  if (!existsSync(abs)) return [];
  if (statSync(abs).isFile()) return [dir];
  const out = [];
  for (const name of readdirSync(abs).sort()) {
    if (SKIP.has(name) || name.startsWith('.')) continue;
    out.push(...walk(root, join(dir, name)));
  }
  return out;
}

const dirs = (root, dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : []);

/**
 * The build output a release needs, relative to the repository root: each catalog plugin's dist/, each app in Apps/,
 * and the Work Home template's Home app. Throws, naming the file, when one is missing (the build did not run or failed).
 */
export function builtFiles(root) {
  const want = [];
  for (const id of dirs(root, 'catalog/plugins')) {
    if (!existsSync(join(root, 'catalog/plugins', id, 'manifest.json'))) continue;
    want.push(`catalog/plugins/${id}/dist/main.js`, `catalog/plugins/${id}/dist/manifest.json`);
  }
  for (const app of dirs(root, 'Apps')) want.push(`Apps/${app}/view.js`, `Apps/${app}/view.css`);
  want.push('templates/work-home/Apps/Home/view.js', 'templates/work-home/Apps/Home/view.css');
  const missing = want.filter((f) => !existsSync(join(root, f)));
  if (missing.length) throw new Error(`not built: ${missing.join(', ')}. Run pnpm build:release first.`);
  // A plugin's dist may hold more than the two files every plugin has (accounts.js, styles.css).
  const extra = dirs(root, 'catalog/plugins').flatMap((id) => walk(root, `catalog/plugins/${id}/dist`));
  return [...new Set([...want, ...extra])].sort();
}

/**
 * What the release artifact holds, relative to the repository root (the artifact keeps these paths): the catalog and
 * everything it installs, the built-in apps, the design-system stylesheet, the agent plugin, and the scaffolder with
 * its vendored files. Run `node packages/create-helenite/vendor.mjs` first.
 */
export function shippedFiles(root) {
  const files = [
    // An app's package.json builds it from packages/, which the artifact leaves out: shipped, Reload would run it and fail.
    ...tracked(root, ['catalog.json', 'README.md', 'Apps', 'templates', 'packages/helenite-cc']).filter((f) => !f.startsWith('packages/helenite-cc/test/') && !/^Apps\/[^/]+\/package\.json$/.test(f)),
    ...tracked(root, ['bin.mjs', 'adopt.mjs', 'submit.mjs', 'assets.mjs', 'package.json', 'README.md', 'templates'].map((f) => `packages/create-helenite/${f}`)),
    ...builtFiles(root),
    ...walk(root, 'packages/base-theme/dist'),
    ...walk(root, 'packages/create-helenite/vendor'),
  ];
  if (!existsSync(join(root, 'packages/create-helenite/vendor/ui-kit.js'))) throw new Error('packages/create-helenite/vendor is missing: run node packages/create-helenite/vendor.mjs');
  if (!existsSync(join(root, 'packages/base-theme/dist/design-system.css'))) throw new Error('packages/base-theme/dist is missing: run pnpm build');
  return [...new Set(files)].sort();
}

/** The files git tracks under `paths` (sources exactly as committed, dotfiles included). */
function tracked(root, paths) {
  return execFileSync('git', ['ls-files', '-z', '--', ...paths], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
}

/** Every catalog entry kept in this repository names files the release carries. Returns one message per missing file. */
export function catalogGaps(root, shipped) {
  const have = new Set(shipped);
  const catalog = JSON.parse(readFileSync(join(root, 'catalog.json'), 'utf8'));
  return catalog.entries.filter((e) => e.path).flatMap((e) => e.files.filter((f) => !have.has(`${e.path}/${f}`)).map((f) => `${e.id}: ${e.path}/${f}`));
}

/**
 * The release version: `<major>.<minor>` from package.json's version, then the number of commits on main. The
 * number rises with every merge (a merge commit also counts the branch's commits) and anyone can work it out again
 * from the commit.
 * HELENITE_EXTRAS_VERSION overrides it.
 */
export function releaseVersion(root, env = process.env) {
  if (env.HELENITE_EXTRAS_VERSION) return env.HELENITE_EXTRAS_VERSION;
  const base = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
  const m = /^(\d+)\.(\d+)\./.exec(base ?? '');
  if (!m) throw new Error('package.json has no version (major.minor.patch)');
  const count = execFileSync('git', ['rev-list', '--count', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  return `${m[1]}.${m[2]}.${count}`;
}
