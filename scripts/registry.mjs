// The registry's command line. registry/<id>.json is one file per item (packages/registry has the rules).
//
//   node scripts/registry.mjs generate              writes catalog.json from registry/
//   node scripts/registry.mjs check [id...]         scans entries (all of them with no id); fails on a `fail` finding
//   node scripts/registry.mjs index [--out <file>]  writes index.json (to stdout without --out) and, with it,
//                                                   community-ids.json beside it
//
// check and index ask GitHub, osv.dev and Obsidian's plugin list (GITHUB_TOKEN raises GitHub's limit). Entries with a
// `path` are read from this folder, so build them first (`pnpm build:release`). Nothing from another repository is
// installed, built or run.
import { readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toCatalog, validateEntry, validateMaintainer } from '../packages/registry/src/index.js';
import { buildIndex } from './registry/build.mjs';
import { communityIds } from './registry/lookups.mjs';

const here = dirname(fileURLToPath(import.meta.url));

/** Reads registry/ under `root`. Returns { entries, maintainer, errors }: the valid entries and one message per problem. */
export function readRegistry(root) {
  const errors = [];
  const entries = [];
  let maintainer = null;
  const dir = join(root, 'registry');
  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith('.json')) {
      if (!file.startsWith('.')) errors.push(`registry/${file}: only .json files belong here`);
      continue;
    }
    let json;
    try {
      json = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    } catch (e) {
      errors.push(`registry/${file}: ${e.message}`);
      continue;
    }
    const isMaintainer = file === 'maintainer.json';
    const problems = isMaintainer ? validateMaintainer(json) : validateEntry(json, file.slice(0, -'.json'.length));
    errors.push(...problems.map((p) => `registry/${file}: ${p}`));
    if (problems.length) continue;
    if (isMaintainer) maintainer = json;
    else entries.push(json);
  }
  return { entries, maintainer, errors };
}

/** catalog.json's text for registry/ under `root`. Throws, naming every problem, when an entry file is bad. */
export function catalogText(root) {
  const { entries, errors } = readRegistry(root);
  if (errors.length) throw new Error(errors.join('\n'));
  return JSON.stringify(toCatalog(entries), null, 2) + '\n';
}

/**
 * Scans `ids` (every entry when empty). `errors` are the registry files that are bad or missing, which fail the check
 * along with every `fail` finding.
 */
export async function check(root, ids = [], options) {
  const { entries, maintainer, errors } = readRegistry(root);
  const named = (error) => error.startsWith('registry/maintainer.json') || ids.some((id) => error.startsWith(`registry/${id}.json`));
  const relevant = ids.length ? errors.filter(named) : errors;
  // Without it nothing can be scanned, which must not pass.
  if (!maintainer && !relevant.some((e) => e.startsWith('registry/maintainer.json'))) relevant.push('registry/maintainer.json: is missing');
  const unknown = ids.filter((id) => !entries.some((e) => e.id === id) && !errors.some((e) => e.startsWith(`registry/${id}.json`)));
  relevant.push(...unknown.map((id) => `registry/${id}.json: there is no such entry`));
  const chosen = ids.length ? entries.filter((e) => ids.includes(e.id)) : entries;
  const index = maintainer ? await buildIndex(root, { entries: chosen, maintainer }, options) : null;
  const failed = relevant.length > 0 || Boolean(index?.entries.some((e) => e.findings.some((f) => f.level === 'fail')));
  return { errors: relevant, index, failed };
}

/** The findings of a check, a line each. */
export function report({ errors, index }) {
  const lines = errors.map((e) => `FAIL ${e}`);
  for (const e of index?.entries ?? []) {
    lines.push(`${e.id} ${e.version ?? '(no version)'} [${e.badge}]`);
    for (const f of e.findings) lines.push(`  ${f.level === 'fail' ? 'FAIL' : 'warn'} ${f.rule}${f.file ? ` (${f.file})` : ''}: ${f.message}`);
  }
  // A manifest's text must not start a line of its own in a log (GitHub reads `::` lines as commands).
  return lines.map((line) => line.replace(/[\x00-\x1f\x7f\u2028\u2029]+/g, ' ')).join('\n');
}

async function main([command, ...args]) {
  const root = resolve(here, '..');
  const options = { token: process.env.GITHUB_TOKEN };
  if (command === 'generate') {
    writeFileSync(join(args[0] ? resolve(args[0]) : root, 'catalog.json'), catalogText(args[0] ? resolve(args[0]) : root));
    console.log('wrote catalog.json');
  } else if (command === 'check' && !args.some((a) => a.startsWith('-'))) {
    const result = await check(root, args, options);
    console.log(report(result));
    if (result.failed) process.exitCode = 1;
  } else if (command === 'index' && (args.length === 0 || (args.length === 2 && args[0] === '--out'))) {
    const registry = readRegistry(root);
    if (!registry.maintainer) registry.errors.push('registry/maintainer.json: is missing or bad');
    if (registry.errors.length) throw new Error(registry.errors.join('\n'));
    const ids = await communityIds(globalThis.fetch);
    const index = await buildIndex(root, registry, { ...options, communityIds: ids });
    const text = JSON.stringify(index, null, 2) + '\n';
    if (args.length) {
      writeFileSync(resolve(args[1]), text);
      // Published beside index.json: Plugin Studio's Publish page flags a taken id from it.
      writeFileSync(join(dirname(resolve(args[1])), 'community-ids.json'), `${JSON.stringify([...ids].sort())}\n`);
    } else process.stdout.write(text);
    if (args.length) console.log(`wrote ${args[1]}: ${index.entries.map((e) => e.id).join(', ')}`);
  } else {
    console.error('Usage: node scripts/registry.mjs generate | check [id...] | index [--out <file>]');
    process.exitCode = 2;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  await main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
