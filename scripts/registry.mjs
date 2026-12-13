// The registry's command line. registry/<id>.json is one file per item (packages/registry has the rules).
//
//   node scripts/registry.mjs generate      writes catalog.json from registry/
import { readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toCatalog, validateEntry, validateMaintainer } from '../packages/registry/src/index.js';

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

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const [command, folder] = process.argv.slice(2);
  const root = folder ? resolve(folder) : resolve(here, '..');
  if (command !== 'generate') {
    console.error('Usage: node scripts/registry.mjs generate [repository folder]');
    process.exit(2);
  }
  try {
    writeFileSync(join(root, 'catalog.json'), catalogText(root));
    console.log('wrote catalog.json');
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
