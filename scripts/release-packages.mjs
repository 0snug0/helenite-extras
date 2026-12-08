// Usage: node scripts/release-packages.mjs <version> [--publish]
// Run by CI after the release tag is made. Sets <version> on the packages app authors depend on, packs each into
// out/packages/*.tgz (pnpm turns `workspace:*` into the version), and with --publish publishes them to npm, where an
// app's `npm update` finds them. Publishing needs NODE_AUTH_TOKEN (the repository's NPM_TOKEN secret): without one the
// tarballs are only attached to the GitHub release.
// The version is written into the checkout's package.json files and never committed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
/** The published packages, in dependency order (ui-kit depends on ui). */
export const PUBLISHED = ['ui', 'ui-kit', 'connectors', 'create-helenite'];

const [version] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('usage: node scripts/release-packages.mjs X.Y.Z [--publish]');
  process.exit(1);
}
const out = join(root, 'out/packages');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

for (const dir of PUBLISHED) {
  const file = join(root, 'packages', dir, 'package.json');
  const pkg = JSON.parse(readFileSync(file, 'utf8'));
  pkg.version = version;
  writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n');
}
for (const dir of PUBLISHED) execFileSync('pnpm', ['pack', '--pack-destination', out], { cwd: join(root, 'packages', dir), stdio: 'inherit' });
console.log(`packed ${readdirSync(out).join(', ')}`);

if (process.argv.includes('--publish')) {
  if (!process.env.NODE_AUTH_TOKEN) {
    console.log('::notice::No NPM_TOKEN secret: the packages are attached to the release but not published to npm.');
  } else {
    for (const dir of PUBLISHED) {
      execFileSync('pnpm', ['publish', '--access', 'public', '--no-git-checks'], { cwd: join(root, 'packages', dir), stdio: 'inherit' });
    }
  }
}
