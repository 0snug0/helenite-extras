// The rules for catalog.json. The app's plugin browser (plugins/core-plugin-browser/src/extras.ts) applies the same rules
// when it reads the catalog, so keep the two in step.
import { catalogFields, entryProblem } from '../packages/registry/src/rules.js';

export { KINDS, ROOTS, safeRelative } from '../packages/registry/src/rules.js';

/**
 * @param {unknown} json `{ entries: CatalogEntry[] }`
 * @returns {{ entries: object[], errors: string[] }} the entries that passed, and one message per entry that did not
 */
export function validateCatalog(json) {
  const errors = [];
  const entries = [];
  const list = json && typeof json === 'object' ? json.entries : undefined;
  if (!Array.isArray(list)) return { entries, errors: ['catalog.json has no "entries" array'] };
  const seen = new Set();
  list.forEach((e, i) => {
    const at = `entries[${i}]${e && typeof e.id === 'string' ? ` (${e.id})` : ''}`;
    const fail = (why) => void errors.push(`${at}: ${why}`);
    const problem = entryProblem(e);
    if (problem) return fail(problem);
    if (seen.has(e.id)) return fail('duplicate id');
    seen.add(e.id);
    entries.push(catalogFields(e));
  });
  return { entries, errors };
}
