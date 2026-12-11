// ensureGitignore: keeps a vault's .gitignore holding one Helenite-managed block (rules/vault-gitignore.json) and nothing else
// of ours. Pure text in, text out, so the desktop app (createVault, vault open, harness launch) and the tests use the same code.
// Also: `node scripts/vault-gitignore.mjs --write <file>...` rewrites the block in the templates' .gitignore files.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BEGIN = '# >>> helenite-managed >>>';
export const END = '# <<< helenite-managed <<<';
const NOTE = '# Kept up to date by Helenite: edit outside this block, not inside it.';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export function loadCatalog(file = join(root, 'rules/vault-gitignore.json')) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** The catalog's paths in order: Helenite state, local files, then the given agents (all of them when `agents` is omitted). */
export function catalogPaths(catalog, agents) {
  const ids = agents ?? Object.keys(catalog.agents);
  return [...Object.values(catalog.groups).flat(), ...ids.flatMap((id) => catalog.agents[id] ?? [])];
}

const trimmed = (l) => l.trim();

/** Splits the text into the lines before the managed block, the block, and the lines after it (block is null when absent). */
function split(text) {
  const lines = text.split('\n');
  const a = lines.findIndex((l) => trimmed(l) === BEGIN);
  const b = a < 0 ? -1 : lines.findIndex((l, i) => i > a && trimmed(l) === END);
  if (a < 0 || b < 0) return { before: lines, block: null, after: [] };
  return { before: lines.slice(0, a), block: lines.slice(a, b + 1), after: lines.slice(b + 1) };
}

/**
 * The .gitignore text with the managed block holding the catalog's paths. Lines outside the block are never changed, and a path
 * the user already wrote outside it is left out of the block. Returns { text, changed, added } where `added` lists the paths
 * new to the block. With the same input it returns the same text (changed false): a caller writes only when `changed`.
 */
export function ensureGitignore(text, catalog, { agents } = {}) {
  const { before, block, after } = split(text ?? '');
  const outside = new Set([...before, ...after].map(trimmed));
  const paths = catalogPaths(catalog, agents).filter((p) => !outside.has(p));
  const old = new Set((block ?? []).map(trimmed));
  const added = paths.filter((p) => !old.has(p));
  const fresh = [BEGIN, NOTE, ...paths, END];
  let next;
  if (block) next = [...before, ...fresh, ...after].join('\n');
  else {
    const head = before.join('\n').replace(/\s+$/, '');
    next = `${head ? `${head}\n\n` : ''}${fresh.join('\n')}\n`;
  }
  return { text: next, changed: next !== text, added };
}

/** Top-level dot-folders that the catalog and the .gitignore do not cover: the ones to suggest, never to add by themselves. */
export function unknownDotFolders(names, gitignoreText, catalog) {
  const ignored = new Set((gitignoreText ?? '').split('\n').map(trimmed).map((l) => l.replace(/^\//, '').replace(/\/$/, '')));
  const known = new Set([...catalog.knownFolders, ...catalogPaths(catalog).map((p) => p.replace(/^\//, '').split('/')[0].replace(/\*$/, ''))]);
  return names.filter((n) => n.startsWith('.') && !known.has(n) && !ignored.has(n));
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === '--write') {
  const catalog = loadCatalog();
  for (const file of process.argv.slice(3)) {
    const r = ensureGitignore(existsSync(file) ? readFileSync(file, 'utf8') : '', catalog);
    if (r.changed) writeFileSync(file, r.text);
    console.log(`${r.changed ? 'wrote' : 'current'} ${file}`);
  }
}
