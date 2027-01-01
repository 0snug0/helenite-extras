// Usage: node scripts/release-packages.mjs <version> [--publish | --vendor]
// Run by CI after the release tag is made. Sets <version> on the packages app authors depend on, builds each one's
// dist/ (JS and .d.ts files, from the TypeScript source), packs each into out/packages/*.tgz (pnpm turns `workspace:*`
// into the version and swaps in publishConfig's main, types and exports, which name dist/), and with --publish publishes
// them to npm, where an app's `npm update` finds them. Publishing uses npm trusted publishing: in a GitHub Actions job
// with the id-token permission, pnpm trades the job's OIDC token for a short-lived npm one (each package names
// 0snug0/helenite-extras and release.yml as its trusted publisher on npmjs.com); a NODE_AUTH_TOKEN, if set, is the
// fallback. Without either, or when publishing fails, the tarballs are only attached to the GitHub release (a warning,
// not a failure). --vendor packs only VENDORED into create-helenite's vendor/packages/ instead, before the release is tagged.
// The version is written into the checkout's package.json files while it runs and taken out again, also when a step
// fails: nothing tracked is left changed. In the workspace the packages keep resolving src/*.ts: only a packed copy uses
// dist/. Helenite's packaging runs --vendor in its extras submodule, on macOS and Windows.
import { execFileSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
/** The published packages, in dependency order (ui-kit depends on ui). */
export const PUBLISHED = ['types', 'ui', 'ui-kit', 'connectors', 'create-helenite'];
/** The packages whose source is TypeScript under src/: they ship a dist/ built from it. */
export const BUILT = ['ui', 'ui-kit', 'connectors'];
/** The packages create-helenite ships as tarballs in vendor/packages/ (--vendor), for new projects to link (--packages local). */
export const VENDORED = ['types', 'ui', 'ui-kit'];

/** Every file under `dir`, recursively. */
const walk = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));

/**
 * The specifier with the extension Node's ESM loader needs: tsc keeps `./states` as it is written, which a bundler
 * resolves and Node does not. A folder import becomes `<folder>/index.js`. Bare specifiers are left alone.
 */
export function withExtension(spec, fromDir) {
  if (!/^\.\.?\//.test(spec) || /\.(m?js|json|css)$/.test(spec)) return spec;
  const target = join(fromDir, spec);
  if (existsSync(`${target}.js`)) return `${spec}.js`;
  if (existsSync(join(target, 'index.js'))) return `${spec}/index.js`;
  return spec;
}

/** Rewrites the relative imports and exports of every .js and .d.ts file under `dist` (see withExtension). */
export function fixSpecifiers(dist) {
  for (const file of walk(dist).filter((f) => /\.(js|d\.ts)$/.test(f))) {
    const text = readFileSync(file, 'utf8');
    const out = text.replace(/((?:\bfrom|\bimport)\s*\(?\s*)(["'])(\.\.?\/[^"']+)\2/g, (_, lead, q, spec) => `${lead}${q}${withExtension(spec, dirname(file))}${q}`);
    if (out !== text) writeFileSync(file, out);
  }
}

/**
 * Builds packages/<dir>/dist: JS and .d.ts files from src/ with the workspace's tsc (the package's own tsconfig, its
 * tests left out), the other files of src/ (such as ui-kit.css) copied as they are, and relative imports given their
 * extension. Fails when publishConfig.exports names a dist/ file the build did not write.
 */
export function buildDist(dir) {
  const pkgDir = join(root, 'packages', dir);
  const dist = join(pkgDir, 'dist');
  rmSync(dist, { recursive: true, force: true });
  const own = JSON.parse(readFileSync(join(pkgDir, 'tsconfig.json'), 'utf8'));
  // The declarations a package's source leans on (connectors: the `helenite` module's types) stay in; tests do not.
  const include = ['src', ...(own.include ?? []).filter((p) => p.endsWith('.d.ts'))];
  const config = join(pkgDir, 'tsconfig.publish.json');
  writeFileSync(config, JSON.stringify({
    extends: './tsconfig.json',
    compilerOptions: { noEmit: false, declaration: true, outDir: 'dist', rootDir: 'src', sourceMap: false },
    include,
    exclude: ['src/**/*.test.ts'],
  }, null, 2));
  try {
    // TypeScript's own entry, run with this Node: node_modules/.bin/tsc is a shell script, which Windows cannot execute.
    const tsPackage = createRequire(join(root, 'package.json')).resolve('typescript/package.json');
    const tsc = join(dirname(tsPackage), JSON.parse(readFileSync(tsPackage, 'utf8')).bin.tsc);
    execFileSync(process.execPath, [tsc, '-p', config], { cwd: pkgDir, stdio: 'inherit' });
  } finally {
    rmSync(config, { force: true });
  }
  for (const file of walk(join(pkgDir, 'src')).filter((f) => !/\.tsx?$/.test(f))) {
    const to = join(dist, relative(join(pkgDir, 'src'), file));
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(file, to);
  }
  fixSpecifiers(dist);
  const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
  const named = [pkg.publishConfig.main, pkg.publishConfig.types, ...Object.values(pkg.publishConfig.exports).flatMap((e) => (typeof e === 'string' ? [e] : Object.values(e)))];
  const missing = named.filter((f) => !existsSync(join(pkgDir, f)));
  if (missing.length) throw new Error(`${dir}: publishConfig names ${missing.join(', ')}, which the build did not write`);
}

/** Writes `version` into each package.json of `files`, runs `work`, and puts the files back as they were, also when it throws. */
export function withVersion(files, version, work) {
  const original = files.map((file) => [file, readFileSync(file, 'utf8')]);
  try {
    for (const [file, text] of original) writeFileSync(file, `${JSON.stringify({ ...JSON.parse(text), version }, null, 2)}\n`);
    return work();
  } finally {
    for (const [file, text] of original) writeFileSync(file, text);
  }
}

/** Runs pnpm. On Windows it is a .cmd file, which only a shell starts, and a shell needs each argument quoted. */
function pnpm(args, options) {
  if (process.platform === 'win32') execFileSync('pnpm', args.map((a) => `"${a}"`), { ...options, stdio: 'inherit', shell: true });
  else execFileSync('pnpm', args, { ...options, stdio: 'inherit' });
}

function main() {
  const [version] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
    console.error('usage: node scripts/release-packages.mjs X.Y.Z [--publish | --vendor]');
    process.exit(1);
  }
  withVersion(PUBLISHED.map((dir) => join(root, 'packages', dir, 'package.json')), version, () => pack(version));
}

function pack(version) {
  const out = join(root, 'out/packages');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const vendor = process.argv.includes('--vendor');
  const packing = vendor ? VENDORED : PUBLISHED;
  for (const dir of BUILT.filter((d) => packing.includes(d))) buildDist(dir);
  // create-helenite's prepack (vendor.mjs) records the packages' version in vendor/packages.json: this one.
  const env = { ...process.env, HELENITE_EXTRAS_VERSION: version };
  for (const dir of packing) pnpm(['pack', '--pack-destination', out], { cwd: join(root, 'packages', dir), env });
  console.log(`packed ${readdirSync(out).join(', ')}`);
  if (vendor) {
    const dest = join(root, 'packages/create-helenite/vendor/packages');
    rmSync(dest, { recursive: true, force: true });
    mkdirSync(dest, { recursive: true });
    for (const dir of VENDORED) copyFileSync(join(out, `helenite-${dir}-${version}.tgz`), join(dest, `${dir}.tgz`));
    console.log(`vendored ${VENDORED.join(', ')} into ${relative(root, dest)}`);
    return;
  }

  if (process.argv.includes('--publish')) {
    let published = false;
    if (!process.env.ACTIONS_ID_TOKEN_REQUEST_URL && !process.env.NODE_AUTH_TOKEN) {
      console.log('::notice::No id-token permission and no NODE_AUTH_TOKEN: the packages are attached to the release but not published to npm.');
    } else {
      try {
        for (const dir of PUBLISHED) {
          const cwd = join(root, 'packages', dir);
          const { name } = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
          // A re-run after a partial publish skips the versions npm already has (npm never takes one twice).
          if (onNpm(name, version)) {
            console.log(`${name}@${version} is already on npm`);
            continue;
          }
          pnpm(['publish', '--access', 'public', '--no-git-checks'], { cwd, env });
        }
        published = true;
      } catch (e) {
        // The GitHub release still goes out; --packages local links the packages create-helenite ships meanwhile.
        console.log(`::warning::Publishing to npm failed, so the packages are only attached to the release: ${String(e.message).split('\n')[0]}`);
      }
    }
    // The release workflow's scaffold check job runs only when the packages reached npm.
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `published=${published}\n`);
  }
}

/** Whether npm has <name>@<version>: `npm view` prints the version when it does, nothing (or fails) when not. */
export function onNpm(name, version) {
  try {
    return execFileSync('npm', ['view', `${name}@${version}`, 'version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() === version;
  } catch {
    return false;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
