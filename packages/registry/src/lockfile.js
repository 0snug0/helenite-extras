// The packages a lockfile says are installed for production, for the vulnerability lookup. No Node or DOM calls.
import { parse as parseYaml } from 'yaml';

const dedupe = (list) => [...new Map(list.map((p) => [`${p.name}@${p.version}`, p])).values()];

function npmLock(text) {
  const lock = JSON.parse(text);
  if (!lock.packages) throw new Error('package-lock.json version 1 is not read');
  return Object.entries(lock.packages)
    .filter(([path, p]) => path.includes('node_modules/') && !p.dev && !p.link && p.version)
    .map(([path, p]) => ({ name: p.name ?? path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length), version: p.version }));
}

/** `a/b` seen from `dir`, for pnpm's `link:` versions. */
function joinDir(dir, to) {
  const parts = dir === '.' ? [] : dir.split('/');
  for (const s of to.split('/')) {
    if (s === '..') parts.pop();
    else if (s !== '.' && s !== '') parts.push(s);
  }
  return parts.join('/') || '.';
}

function pnpmLock(text, importer) {
  const lock = parseYaml(text);
  const importers = lock.importers ?? { '.': lock };
  const snapshots = lock.snapshots ?? lock.packages ?? {};
  const out = [];
  const seen = new Set();
  const queue = [];
  const take = (dir, deps) => {
    for (const [name, value] of Object.entries(deps ?? {})) queue.push([dir, name, String(typeof value === 'object' ? value.version : value)]);
  };
  const enter = (dir) => {
    if (seen.has(dir) || !importers[dir]) return;
    seen.add(dir);
    take(dir, importers[dir].dependencies);
    take(dir, importers[dir].optionalDependencies);
  };
  if (importer !== undefined && !importers[importer]) throw new Error(`the lockfile has no importer "${importer}"`);
  for (const dir of importer === undefined ? Object.keys(importers) : [importer]) enter(dir);
  while (queue.length) {
    const [dir, name, ref] = queue.shift();
    if (ref.startsWith('link:')) {
      enter(joinDir(dir, ref.slice('link:'.length)));
      continue;
    }
    // An alias names another package: `name: other@1.0.0`.
    const bare = ref.replace(/\(.*$/, '');
    const alias = bare.lastIndexOf('@') > 0;
    const key = alias ? ref : `${name}@${ref}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(alias ? { name: bare.slice(0, bare.lastIndexOf('@')), version: bare.slice(bare.lastIndexOf('@') + 1) } : { name, version: bare });
    const snap = snapshots[key] ?? snapshots[`/${key}`];
    take(dir, snap?.dependencies);
    take(dir, snap?.optionalDependencies);
  }
  return out;
}

function yarnLock(text) {
  const out = [];
  let name = null;
  for (const line of text.split('\n')) {
    if (/^\S.*:\s*$/.test(line)) {
      const first = line.replace(/:\s*$/, '').split(',')[0].trim().replace(/^"|"$/g, '');
      const at = first.lastIndexOf('@');
      name = at > 0 && !first.includes('@workspace:') ? first.slice(0, at) : null;
      continue;
    }
    const m = name && /^\s+version:?\s+"?([^"\s]+)"?/.exec(line);
    if (m) {
      out.push({ name, version: m[1] });
      name = null;
    }
  }
  return out;
}

export const LOCKFILES = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock'];

/**
 * @param {string} name the lockfile's file name
 * @param {string} [importer] a pnpm workspace folder: only what it depends on
 * @returns {{ name: string, version: string }[]} throws when the file cannot be read
 */
export function lockedPackages(name, text, importer) {
  if (name === 'package-lock.json') return dedupe(npmLock(text));
  if (name === 'pnpm-lock.yaml') return dedupe(pnpmLock(text, importer));
  if (name === 'yarn.lock') return dedupe(yarnLock(text));
  throw new Error(`${name} is not a lockfile this reads`);
}
