// Scans entries of registry/ into index.json's shape.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { scanItem } from '../../packages/registry/src/index.js';
import { readRepo } from './github.mjs';
import { readLocal } from './local.mjs';
import { communityIds, dependencyHealth } from './lookups.mjs';

/** The current Helenite: the version the `helenite` module's types describe. null when they cannot be read. */
export function currentHelenite(root) {
  try {
    return /HELENITE_VERSION = "(\d+\.\d+\.\d+)"/.exec(readFileSync(join(root, 'packages/types/helenite.d.ts'), 'utf8'))?.[1] ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {string} root the repository
 * @param {{ entries: object[], maintainer: object }} registry
 * @param {{ fetch?: typeof fetch, token?: string, now?: Date, communityIds?: Set<string>, heleniteVersion?: string | null }} [options]
 * @returns {Promise<import('../../packages/registry/src/index.js').RegistryIndex>}
 */
export async function buildIndex(root, { entries, maintainer }, { fetch = globalThis.fetch, token, now = new Date(), communityIds: known, heleniteVersion = currentHelenite(root) } = {}) {
  const ids = known ?? (entries.length ? await communityIds(fetch) : new Set());
  const out = [];
  for (const entry of [...entries].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const { packages, ...item } = entry.path !== undefined ? readLocal(root, entry) : await readRepo(entry, { fetch, token });
    item.dependencies = await dependencyHealth(fetch, packages);
    const input = { entry, maintainer, communityIds: ids, now, heleniteVersion };
    try {
      out.push(scanItem({ ...input, item }));
    } catch (e) {
      // One item's files must not stop the whole index.
      const problem = { level: 'fail', rule: 'scan-error', message: `The files could not be checked: ${e.message}`, file: null };
      out.push(scanItem({ ...input, item: { files: [], unreadable: true, problems: [problem] } }));
    }
  }
  return { version: 1, generated: now.toISOString(), entries: out };
}
