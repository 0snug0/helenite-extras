// Usage: node scripts/release.mjs <tag>
// Run by CI (.github/workflows/release.yml) on a built checkout of main. Main holds no build output, but the app's
// plugin browser reads catalog.json and each item's files at the latest release tag, so the tag points at a commit of
// its own: main's commit plus the built files (git-ignored, so added by force). It is never merged back.
// Push it with `git push origin <tag>`.
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtFiles } from './release-files.mjs';
import { validateCatalog } from './catalog.mjs';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tag = process.argv[2];
if (!tag || !/^v\d+\.\d+\.\d+/.test(tag)) {
  console.error('usage: node scripts/release.mjs vX.Y.Z');
  process.exit(1);
}
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
// Built files are ignored, so a built checkout is still clean; anything else means the commit is not main's.
if (git('status', '--porcelain', '--untracked-files=no') !== '') {
  console.error('the working tree has changes to tracked files: release from a clean checkout');
  process.exit(1);
}
const { errors } = validateCatalog(JSON.parse(readFileSync(join(root, 'catalog.json'), 'utf8')));
if (errors.length) throw new Error(`catalog.json is invalid:\n${errors.join('\n')}`);

const files = builtFiles(root);
git('switch', '--detach');
git('add', '-f', '--', ...files);
const id = ['-c', 'user.name=helenite-release', '-c', 'user.email=helenite-release@users.noreply.github.com'];
git(...id, 'commit', '-m', `release ${tag}: main ${git('rev-parse', '--short', 'HEAD')} plus its build`);
git(...id, 'tag', '-a', tag, '-m', `release ${tag}`);
console.log(`tagged ${tag} with ${files.length} built files`);
