// The vault ignore catalog (rules/vault-gitignore.json) and ensureGitignore: one managed block, user lines untouched, no drift.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { BEGIN, END, catalogPaths, ensureGitignore, loadCatalog, unknownDotFolders } from '../scripts/vault-gitignore.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalog = loadCatalog();
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('an absent .gitignore gets just the block, with Helenite state and agent folders', () => {
  const r = ensureGitignore('', catalog);
  assert.ok(r.changed && r.text.startsWith(BEGIN) && r.text.trimEnd().endsWith(END));
  for (const p of ['.helenite/', '/Chats/', '.DS_Store', '.omc/', '.claude/worktrees/', '.superpowers/']) assert.ok(r.text.split('\n').includes(p), p);
  assert.ok(!r.text.split('\n').includes('.claude/'));
});

test('running it twice changes nothing', () => {
  const once = ensureGitignore('node_modules/\n', catalog).text;
  const twice = ensureGitignore(once, catalog);
  assert.equal(twice.changed, false);
  assert.equal(twice.text, once);
});

test('lines outside the block are kept, and a path the user already wrote is not repeated inside it', () => {
  const user = 'dist/\n.omc/\n\n# mine\nsecret.txt\n';
  const r = ensureGitignore(user, catalog);
  assert.ok(r.text.startsWith('dist/\n.omc/\n\n# mine\nsecret.txt\n'));
  const inside = r.text.slice(r.text.indexOf(BEGIN));
  assert.ok(!inside.split('\n').includes('.omc/'));
  // lines after the block survive a rewrite
  const edited = `${r.text}after.txt\n`;
  assert.ok(ensureGitignore(edited, catalog).text.endsWith('after.txt\n'));
});

test('a new catalog entry is added to an existing block once and reported', () => {
  const old = ensureGitignore('', catalog).text;
  const next = { ...catalog, agents: { ...catalog.agents, newagent: ['.newagent/'] } };
  const r = ensureGitignore(old, next);
  assert.deepEqual(r.added, ['.newagent/']);
  assert.equal(ensureGitignore(r.text, next).changed, false);
});

test('only the enabled agents are written when a list is given', () => {
  const r = ensureGitignore('', catalog, { agents: ['omc'] });
  assert.ok(r.text.includes('.omc/') && !r.text.includes('.gemini/'));
});

test('unknown dot-folders are suggested, known and already ignored ones are not', () => {
  assert.deepEqual(unknownDotFolders(['.git', '.omc', '.newagent', '.mine', 'Notes'], 'mine\n/.mine/\n', catalog), ['.newagent']);
});

test('the templates carry the current block and keep their own lines', () => {
  for (const t of ['templates/movie-tv/.gitignore', 'templates/work-home/.gitignore']) {
    const text = read(t);
    assert.equal(ensureGitignore(text, catalog).changed, false, `${t} is stale: node scripts/vault-gitignore.mjs --write ${t}`);
  }
  assert.ok(read('templates/movie-tv/.gitignore').includes('99_Internal/Data/movie-recs-draft.json'));
});

test('rules/code-rules.json exempts every agent and Helenite folder in the catalog, in both copies', () => {
  const folders = catalogPaths(catalog).filter((p) => p.startsWith('.') && p.endsWith('/')).map((p) => p.split('/')[0]).filter((f) => f !== '.obsidian' && f !== '.trash');
  for (const rel of ['rules/code-rules.json', 'catalog/plugins/github/rules/code-rules.json']) {
    const { exemptDirs } = JSON.parse(read(rel));
    for (const f of folders) assert.ok(exemptDirs.includes(f), `${rel} lacks ${f}`);
  }
});

test('.agents/ is in the catalog, written to an empty file, and never reported as unignored afterwards', () => {
  assert.ok(catalogPaths(catalog).includes('.agents/'));
  const r = ensureGitignore('', catalog);
  assert.deepEqual(r.added.slice().sort(), catalogPaths(catalog).slice().sort());
  assert.deepEqual(unknownDotFolders(['.agents'], r.text, catalog), []);
});
