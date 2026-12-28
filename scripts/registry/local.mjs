// Reads a `path` entry from this repository's folder. Its built files must be there (`pnpm build:release`).
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { LOCKFILES, MAX_FILE_BYTES, lockedPackages } from '../../packages/registry/src/index.js';
import { scanned } from './files.mjs';

const isTest = (name) => /^(tests?|__tests__)$|\.(test|spec)\./.test(name);

function hasTests(dir) {
  if (!existsSync(dir)) return false;
  return readdirSync(dir, { withFileTypes: true }).some((d) => {
    if (d.name === 'node_modules' || d.name === 'dist' || d.name.startsWith('.')) return false;
    return isTest(d.name) || (d.isDirectory() && hasTests(join(dir, d.name)));
  });
}

/** Where an item's source is: a plugin's folder above dist/, and a template app's project under setup/. */
function sourceDirs(root, path) {
  const own = path.replace(/\/dist$/, '');
  const app = /^(templates\/[^/]+)\/Apps\/[^/]+$/.exec(path);
  const built = app && `${app[1]}/setup/${basename(path).toLowerCase()}-app`;
  return built && existsSync(join(root, built)) ? [built, own] : [own];
}

/** git's answer, or null: not a checkout, or no such file at that commit. */
function git(root, args) {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

const lastCommit = (root, dirs) => git(root, ['log', '-1', '--format=%cI', '--', ...dirs]) || null;

/** The version a manifest.json or an app.md gives; null when it gives none. */
function versionIn(name, text) {
  if (text === null) return null;
  if (name.endsWith('.md')) return /^version:\s*["']?([^"'\s]+)/m.exec(/^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '')?.[1] ?? null;
  try {
    return JSON.parse(text).version ?? null;
  } catch {
    return null;
  }
}

/** When the version in the item's source last changed: the newest commit whose version differs from the one before it. */
function versionDate(root, dirs) {
  const file = dirs.flatMap((dir) => ['manifest.json', 'app.md'].map((name) => `${dir}/${name}`)).find((f) => existsSync(join(root, f)));
  if (!file) return null;
  // Only commits that touch a line naming the version can have changed it.
  const log = git(root, ['log', '-G', 'version', '--format=%H %cI', '--', file]);
  const at = (rev) => versionIn(file, git(root, ['show', `${rev}:${file}`]));
  for (const line of log ? log.split('\n') : []) {
    const [hash, date] = line.split(' ');
    const version = at(hash);
    if (version !== null && version !== at(`${hash}^`)) return date;
  }
  return null;
}

function license(root, dirs) {
  for (const dir of [...dirs, '.']) {
    const at = join(root, dir);
    if (!existsSync(at)) continue;
    const file = readdirSync(at).find((f) => /^(licen[sc]e|copying)(\.|$)/i.test(f));
    if (file) return file;
    if (existsSync(join(at, 'package.json'))) {
      const { license: named } = JSON.parse(readFileSync(join(at, 'package.json'), 'utf8'));
      if (typeof named === 'string' && named !== 'UNLICENSED') return named;
    }
  }
  return null;
}

/** The packages the item ships with, from its own lockfile or this repository's; null when no lockfile covers it. */
function packages(root, dirs) {
  for (const dir of dirs) {
    const own = LOCKFILES.find((f) => existsSync(join(root, dir, f)));
    if (own) return lockedPackages(own, readFileSync(join(root, dir, own), 'utf8'));
  }
  const workspace = join(root, 'pnpm-lock.yaml');
  const member = dirs.find((dir) => existsSync(join(root, dir, 'package.json')));
  if (!member || !existsSync(workspace)) return null;
  try {
    return lockedPackages('pnpm-lock.yaml', readFileSync(workspace, 'utf8'), member);
  } catch {
    return null; // not a workspace member
  }
}

export function readLocal(root, entry) {
  const problems = [];
  const files = [];
  for (const name of entry.files) {
    const at = join(root, entry.path, name);
    if (!existsSync(at)) continue;
    const stat = lstatSync(at);
    // A link could point anywhere; only the repository's own files are read.
    if (!stat.isFile()) problems.push({ level: 'fail', rule: 'not-a-file', message: `${name} is not a plain file.`, file: name });
    else files.push(scanned(name, stat.size > MAX_FILE_BYTES ? null : readFileSync(at), stat.size));
  }
  const dirs = sourceDirs(root, entry.path);
  const committed = lastCommit(root, [...dirs, entry.path]);
  return {
    files,
    problems,
    license: license(root, dirs),
    released: versionDate(root, dirs) ?? committed,
    lastCommit: committed,
    // This repository's issues are about all of it, not this item: not checked.
    openIssues: null,
    changelog: [],
    tests: dirs.some((dir) => hasTests(join(root, dir))),
    hasSource: true,
    packages: packages(root, dirs),
  };
}
