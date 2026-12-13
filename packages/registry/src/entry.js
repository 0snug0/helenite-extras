// Validation of the registry's own files: registry/<id>.json (written by an item's author) and
// registry/maintainer.json (written by the maintainer). No Node or DOM calls.
import { CATEGORIES, ID, catalogFields, entryProblem, isText } from './rules.js';

const FIELDS = ['id', 'name', 'kind', 'description', 'author', 'repo', 'path', 'files', 'categories', 'screenshots', 'deprecated'];

/** A link the Hub may show: https, with a host and no spaces. */
export const isHttpsUrl = (v) => typeof v === 'string' && /^https:\/\/[^\s/?#]+(?:[/?#]\S*)?$/.test(v);

const listOf = (v, ok) => Array.isArray(v) && v.every(ok);

/**
 * @param {unknown} entry the parsed JSON of registry/<id>.json
 * @param {string} [id] the file's name without .json, which the entry's id must equal
 * @returns {string[]} what is wrong with it; empty when it is good
 */
export function validateEntry(entry, id) {
  const problem = entryProblem(entry);
  if (problem) return [problem];
  const errors = [];
  if (id !== undefined && entry.id !== id) errors.push(`id "${entry.id}" must match the file name "${id}.json"`);
  if (entry.id === 'maintainer') errors.push('"maintainer" is not an id: registry/maintainer.json is the maintainer\'s file');
  const unknown = Object.keys(entry).filter((k) => !FIELDS.includes(k));
  if (unknown.length) errors.push(`unknown field: ${unknown.join(', ')}`);
  if (entry.categories !== undefined && !listOf(entry.categories, (c) => CATEGORIES.includes(c))) errors.push(`categories must be from: ${CATEGORIES.join(', ')}`);
  if (entry.screenshots !== undefined && !listOf(entry.screenshots, isHttpsUrl)) errors.push('screenshots must be a list of https links');
  if (entry.deprecated !== undefined && typeof entry.deprecated !== 'boolean') errors.push('deprecated must be true or false');
  return errors;
}

/**
 * @param {unknown} json the parsed JSON of registry/maintainer.json
 * @returns {string[]} what is wrong with it; empty when it is good
 */
export function validateMaintainer(json) {
  const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (!object(json)) return ['not an object'];
  const errors = [];
  const unknown = Object.keys(json).filter((k) => k !== 'verified' && k !== 'allowShadow');
  if (unknown.length) errors.push(`unknown field: ${unknown.join(', ')}`);
  if (!object(json.verified) || !Object.entries(json.verified).every(([id, version]) => ID.test(id) && isText(version))) errors.push('verified must be { id: version }');
  if (!listOf(json.allowShadow, (id) => typeof id === 'string' && ID.test(id))) errors.push('allowShadow must be a list of ids');
  return errors;
}

/** catalog.json's content for these valid entries: deprecated ones left out, ordered by id. */
export function toCatalog(entries) {
  const listed = entries.filter((e) => !e.deprecated).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { version: 1, entries: listed.map(catalogFields) };
}
