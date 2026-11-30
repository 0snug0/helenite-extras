// This repository is a vault on its own and is also mounted at extras/ inside the app's vault. A link between its notes
// works in both when it is written from the note's own folder and stays inside the repository.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Hidden folders are not part of the vault. Templates are files to copy into a new project or vault, and test fixtures
// are sample notes: neither's links are this repository's.
const SKIP = new Set(['node_modules', 'dist', 'templates', 'fixtures']);
const notes = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (e.name.startsWith('.') || SKIP.has(e.name)) return [];
  const path = join(dir, e.name);
  return e.isDirectory() ? notes(path) : e.name.endsWith('.md') ? [path] : [];
});

/** A note's prose: without fenced blocks and inline code, where a link is only an example. */
const prose = (md) => md.replace(/^(\s*)(`{3,}|~{3,})[\s\S]*?^\s*\2\s*$/gm, '').replace(/`[^`\n]*`/g, '');

test('every link in a note leads to a file of this repository, from the note’s own folder', () => {
  const broken = [];
  let checked = 0;
  for (const file of notes(root)) {
    const text = prose(readFileSync(file, 'utf8'));
    const name = relative(root, file);
    // A wikilink resolves by name across the whole vault, so the app's own notes could answer it there.
    for (const m of text.matchAll(/\[\[[^\]\n]+\]\]/g)) broken.push(`${name}: ${m[0]} (use a relative markdown link)`);
    for (const m of text.matchAll(/\]\(\s*(<[^>\n]+>|[^)\s]+)(?:\s+"[^"\n]*")?\s*\)/g)) {
      const link = m[1].replace(/^<|>$/g, '');
      if (/^([a-z][a-z0-9+.-]*:|#)/i.test(link)) continue;
      checked++;
      const target = resolve(dirname(file), decodeURIComponent(link.split('#')[0]));
      if (relative(root, target).startsWith('..') || link.startsWith('/') || !existsSync(target)) broken.push(`${name}: ${link}`);
    }
  }
  assert.ok(checked > 20, `only ${checked} links found`);
  assert.deepEqual(broken, []);
});
