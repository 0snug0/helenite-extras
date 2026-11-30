import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { globToRegExp, importObsidian, loadRules, normalizeFrontmatter, REPORT } from '../import-obsidian.mjs';

const bin = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin.mjs');
const tmp = mkdtempSync(join(tmpdir(), 'import-obsidian-'));
after(() => rmSync(tmp, { recursive: true, force: true }));
let n = 0;

const FILES = {
  '.obsidian/app.json': '{}',
  '.obsidian/community-plugins.json': '["dataview"]',
  '.obsidian/plugins/dataview/manifest.json': '{"id":"dataview","name":"Dataview","version":"0.5.0"}',
  '.obsidian/plugins/calendar/manifest.json': '{"id":"calendar","name":"Calendar","version":"1.5.0"}',
  '.trash/old.md': 'old',
  '.smart-env/cache.json': '{}',
  'notes/.DS_Store': 'x',
  'notes/Draft.bak': 'x',
  'notes/Draft.bak.md': 'x',
  'notes/Draft.bak2.md': 'x',
  'notes/sub/node_modules/pkg/index.js': 'x',
  'Untitled.md': 'scratch',
  'Untitled 2.base': 'x',
  'Empty.md': '',
  'Blank.md': '  \n\n',
  'Home.md': [
    '---',
    'type: "project"',
    '# a comment stays',
    'Status: "Active"',
    'tags:',
    '  - "work"',
    'related: "[[Kickoff]]"',
    'count: "42"',
    'secret: x',
    'nested:',
    '  - a',
    '---',
    'See [[Kickoff]], [[Meetings/2024-03-05 Kickoff|the kickoff]], ![[Meetings/2024-03-05 Kickoff#Notes]] and [[Kickoff#^abc]].',
    'Picture: ![[diagram.png]] and [md](Meetings/2024-03-05%20Kickoff.md).',
    'Bare: [[2024-03-05 Kickoff]].',
    'Missing: [[Nowhere]]. Code: `[[Meetings/2024-03-05 Kickoff]]`',
    '```',
    '[[Meetings/2024-03-05 Kickoff]]',
    '```',
    '',
  ].join('\n'),
  'Kickoff.md': 'Top-level kickoff\n',
  'Meetings/2024-03-05 Kickoff.md': '---\nType: interview\n---\nBack to [Home](../Home.md) and [[diagram.png]].\n',
  'Meetings/notes/2024-04-01 Retro.md': '# Retro\n',
  'attachments/diagram.png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 255]),
  'a/Same.md': 'first\n',
  'b/same.md': 'second\n',
};

function vault(files = FILES) {
  const dir = join(tmp, `vault-${n++}`);
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), body);
  }
  return dir;
}

/** A hash of every file's path and bytes under dir. */
function hashTree(dir) {
  const h = createHash('sha256');
  const visit = (d, rel) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const r = `${rel}/${e.name}`;
      h.update(r);
      if (e.isDirectory()) visit(join(d, e.name), r);
      else h.update(readFileSync(join(d, e.name)));
    }
  };
  visit(dir, '');
  return h.digest('hex');
}

const RULES = {
  remap: [
    { match: '^Meetings/(\\d{4})-(\\d{2})-\\d{2} (.*)$', to: 'Meetings/$1/$2/$3' },
    { match: '^b/(.*)$', to: 'a/$1' },
  ],
  frontmatter: { keyAliases: { type: 'Type' }, valueAliases: { Type: { interview: 'Interview' } }, dropKeys: ['secret'] },
};
const rulesFile = () => {
  const f = join(tmp, `rules-${n++}.json`);
  writeFileSync(f, JSON.stringify(RULES));
  return f;
};

test('globs: ** spans folders and matches none, * stays in one, [..] is a class', () => {
  assert.ok(globToRegExp('**/.DS_Store').test('.DS_Store'));
  assert.ok(globToRegExp('**/.DS_Store').test('a/b/.DS_Store'));
  assert.ok(globToRegExp('.obsidian/**').test('.obsidian/plugins/x/main.js'));
  assert.ok(!globToRegExp('.obsidian/**').test('.obsidian-x/a'));
  assert.ok(globToRegExp('**/*.bak[0-9]*.*').test('n/Draft.bak2.md'));
  assert.ok(!globToRegExp('*.md').test('a/b.md'));
  assert.ok(globToRegExp('.obsidian-backup*/**').test('.obsidian-backup-2024/app.json'));
});

test('a dry run writes only the report, and the source is untouched', () => {
  const src = vault();
  const before = hashTree(src);
  const dest = join(tmp, `dest-${n++}`);
  const out = execFileSync(process.execPath, [bin, '--import-obsidian', src, dest, '--rules', rulesFile()], { encoding: 'utf8' });
  assert.match(out, /Dry run/);
  assert.deepEqual(readdirSync(dest), [REPORT]);
  assert.equal(hashTree(src), before);
  const report = readFileSync(join(dest, REPORT), 'utf8');
  assert.match(report, /\| Remapped \| 2 \|/);
  assert.match(report, /\| Collisions \| 1 \|/);
  assert.match(report, /\| Dataview \| `dataview` \| 0\.5\.0 \| yes \|/);
  assert.match(report, /\| Calendar \| `calendar` \| 1\.5\.0 \| no \|/);
});

test('skip rules, skipNames and skipEmpty', () => {
  const s = importObsidian({ source: vault(), dest: join(tmp, `dest-${n++}`), rules: loadRules() });
  const rules = Object.fromEntries([...s.skipped].map(([rule, x]) => [rule, x.paths]));
  assert.deepEqual(rules['skip: .obsidian/**'], ['.obsidian/']);
  assert.equal(s.skipped.get('skip: .obsidian/**').count, 4);
  assert.deepEqual(rules['skip: .trash/**'], ['.trash/']);
  assert.deepEqual(rules['skip: **/node_modules/**'], ['notes/sub/node_modules/']);
  assert.deepEqual(rules['skip: **/.DS_Store'], ['notes/.DS_Store']);
  assert.deepEqual(rules['skip: **/*.bak'], ['notes/Draft.bak']);
  assert.deepEqual(rules['skip: **/*.bak.*'], ['notes/Draft.bak.md']);
  assert.deepEqual(rules['skip: **/*.bak[0-9]*.*'], ['notes/Draft.bak2.md']);
  assert.deepEqual(rules['skipNames: Untitled*.md'], ['Untitled.md']);
  assert.deepEqual(rules['skipNames: Untitled*.base'], ['Untitled 2.base']);
  assert.deepEqual(rules.skipEmpty, ['Blank.md', 'Empty.md']);
  assert.ok(!s.plan.some((p) => p.src.startsWith('.')));
});

test('apply: remap with groups, links rewritten after the remap, frontmatter normalized, collision kept first', () => {
  const src = vault();
  const before = hashTree(src);
  const dest = join(tmp, `dest-${n++}`);
  execFileSync(process.execPath, [bin, '--import-obsidian', src, dest, '--rules', rulesFile(), '--apply']);
  assert.equal(hashTree(src), before);
  const read = (p) => readFileSync(join(dest, p), 'utf8');

  // Remap with groups; a file the rules do not match stays where it was.
  assert.ok(existsSync(join(dest, 'Meetings/2024/03/Kickoff.md')));
  assert.ok(!existsSync(join(dest, 'Meetings/2024-03-05 Kickoff.md')));
  assert.ok(existsSync(join(dest, 'Meetings/notes/2024-04-01 Retro.md')));
  assert.deepEqual(readFileSync(join(dest, 'attachments/diagram.png')), FILES['attachments/diagram.png']);

  // Collision: b/same.md remaps onto a/Same.md (case-insensitively); the first is kept.
  assert.deepEqual(readdirSync(join(dest, 'a')), ['Same.md']);
  assert.equal(read('a/Same.md'), 'first\n');
  assert.ok(!existsSync(join(dest, 'b')));

  const home = read('Home.md');
  // Path links follow the remap; links to the root Kickoff still resolve to it and stay as they are.
  assert.match(home, /See \[\[Kickoff\]\], \[\[Meetings\/2024\/03\/Kickoff\|the kickoff\]\], !\[\[Meetings\/2024\/03\/Kickoff#Notes\]\] and \[\[Kickoff#\^abc\]\]\./);
  // The renamed note's bare name would now find the root Kickoff, so it gets the full new path.
  assert.match(home, /Bare: \[\[Meetings\/2024\/03\/Kickoff\]\]\./);
  // A unique basename that still resolves stays as it is; a markdown link gets the new relative path.
  assert.match(home, /Picture: !\[\[diagram\.png\]\] and \[md\]\(Meetings\/2024\/03\/Kickoff\.md\)\./);
  // Unresolved and code are left alone.
  assert.match(home, /Missing: \[\[Nowhere\]\]\. Code: `\[\[Meetings\/2024-03-05 Kickoff\]\]`/);
  assert.match(home, /```\n\[\[Meetings\/2024-03-05 Kickoff\]\]\n```/);
  // Frontmatter: key alias, unquoted plain scalars (not "42"), dropped key, comments and order kept, links in values.
  assert.equal(home.split('---\n')[1], [
    'Type: project',
    '# a comment stays',
    'Status: Active',
    'tags:',
    '  - work',
    'related: "[[Kickoff]]"',
    'count: "42"',
    'nested:',
    '  - a',
    '',
  ].join('\n'));
  // The moved note: value alias, and its relative link back updated for its new folder.
  assert.equal(read('Meetings/2024/03/Kickoff.md'), '---\nType: Interview\n---\nBack to [Home](../../../Home.md) and [[diagram.png]].\n');

  const report = read(REPORT);
  assert.match(report, /^Imported/m);
  assert.match(report, /`Home\.md`: `\[\[Nowhere\]\]` \(not found\)/);
  assert.match(report, /`b\/same\.md` → `a\/same\.md`: kept `a\/Same\.md`/);
});

test('apply refuses a destination with other files unless --force', () => {
  const src = vault({ 'A.md': 'a\n' });
  const dest = join(tmp, `dest-${n++}`);
  mkdirSync(dest);
  writeFileSync(join(dest, 'keep.txt'), 'x');
  assert.throws(() => importObsidian({ source: src, dest, apply: true }), /--force/);
  importObsidian({ source: src, dest, apply: true, force: true });
  assert.equal(readFileSync(join(dest, 'A.md'), 'utf8'), 'a\n');
  // The report a dry run left does not count.
  const dest2 = join(tmp, `dest-${n++}`);
  importObsidian({ source: src, dest: dest2 });
  importObsidian({ source: src, dest: dest2, apply: true });
  assert.ok(existsSync(join(dest2, 'A.md')));
});

test('the destination may not be inside the source', () => {
  const src = vault({ 'A.md': 'a\n' });
  assert.throws(() => importObsidian({ source: src, dest: join(src, 'out') }), /outside/);
  assert.ok(!existsSync(join(src, 'out')));
});

test('frontmatter edits are line based: nothing else changes', () => {
  const fm = { keyAliases: {}, unquote: true, valueAliases: {}, dropKeys: [] };
  const text = '---\r\ntitle: "Hello: world"\r\nwhen: "2024-01-01"\r\nok: "yes"\r\nname: \'Plain\'\r\n---\r\nBody "quoted"\r\n';
  assert.equal(normalizeFrontmatter(text, fm).text, '---\r\ntitle: "Hello: world"\r\nwhen: "2024-01-01"\r\nok: "yes"\r\nname: Plain\r\n---\r\nBody "quoted"\r\n');
  const conflict = normalizeFrontmatter('---\ntype: a\nType: b\n---\n', { ...fm, keyAliases: { type: 'Type' } });
  assert.equal(conflict.text, '---\ntype: a\nType: b\n---\n');
  assert.equal(conflict.changes[0].kind, 'keyAliasConflict');
  assert.equal(normalizeFrontmatter('no frontmatter "x"\n', fm).text, 'no frontmatter "x"\n');
});
