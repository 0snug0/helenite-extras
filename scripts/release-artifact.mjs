// Usage: node scripts/release-artifact.mjs [--version X.Y.Z] [--out <dir>]
// Packs a built checkout (`pnpm build:release`) into <out>/helenite-extras-<version>.tar.gz, with a .sha256 beside it and
// release.json naming both. The archive holds one folder, helenite-extras-<version>/, with the repository's own paths
// (release-files.mjs says which) and a release.json of its own. Helenite's packaging pins one of these by version and
// checksum (packaging/extras-release.json in the app's repository).
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogGaps, releaseVersion, shippedFiles } from './release-files.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const REPO = process.env.GITHUB_REPOSITORY ?? '0snug0/helenite-extras';

/** Builds the artifact; returns what release.json records. */
export function packRelease({ version = releaseVersion(root), out = join(root, 'out/release') } = {}) {
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error(`"${version}" is not a version`);
  const files = shippedFiles(root);
  const gaps = catalogGaps(root, files);
  if (gaps.length) throw new Error(`catalog.json names files the release does not carry:\n${gaps.join('\n')}`);
  const name = `helenite-extras-${version}`;
  const stage = join(out, name);
  rmSync(out, { recursive: true, force: true });
  for (const f of files) {
    mkdirSync(dirname(join(stage, f)), { recursive: true });
    copyFileSync(join(root, f), join(stage, f));
  }
  let commit = '';
  try {
    commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  } catch {}
  writeFileSync(join(stage, 'release.json'), JSON.stringify({ version, commit, files: files.length }, null, 2) + '\n');
  const asset = `${name}.tar.gz`;
  // COPYFILE_DISABLE: macOS tar would otherwise add ._ files for extended attributes.
  execFileSync('tar', ['-czf', asset, name], { cwd: out, env: { ...process.env, COPYFILE_DISABLE: '1' } });
  rmSync(stage, { recursive: true, force: true });
  const sha256 = createHash('sha256').update(readFileSync(join(out, asset))).digest('hex');
  writeFileSync(join(out, `${asset}.sha256`), `${sha256}  ${asset}\n`);
  const record = { version, tag: `v${version}`, commit, asset, sha256, url: `https://github.com/${REPO}/releases/download/v${version}/${asset}`, files: files.length };
  writeFileSync(join(out, 'release.json'), JSON.stringify(record, null, 2) + '\n');
  return record;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const record = packRelease({ version: arg('version'), out: arg('out') ? resolve(arg('out')) : undefined });
  console.log(`packed ${record.files} files into out/release/${record.asset}\nsha256 ${record.sha256}`);
}
