// Scans entries of registry/ into index.json's shape.
import { scanItem } from '../../packages/registry/src/index.js';
import { readRepo } from './github.mjs';
import { readLocal } from './local.mjs';
import { communityIds, dependencyHealth } from './lookups.mjs';

/**
 * @param {string} root the repository
 * @param {{ entries: object[], maintainer: object }} registry
 * @param {{ fetch?: typeof fetch, token?: string, now?: Date, communityIds?: Set<string> }} [options]
 * @returns {Promise<import('../../packages/registry/src/index.js').RegistryIndex>}
 */
export async function buildIndex(root, { entries, maintainer }, { fetch = globalThis.fetch, token, now = new Date(), communityIds: known } = {}) {
  const ids = known ?? (entries.length ? await communityIds(fetch) : new Set());
  const out = [];
  for (const entry of [...entries].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const { packages, ...item } = entry.path !== undefined ? readLocal(root, entry) : await readRepo(entry, { fetch, token });
    item.dependencies = await dependencyHealth(fetch, packages);
    const input = { entry, maintainer, communityIds: ids, now };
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
