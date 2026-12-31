import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('manifest, variants and skills are well formed', () => {
  assert.equal(JSON.parse(readFileSync(join(root, '.claude-plugin/plugin.json'), 'utf8')).name, 'helenite-cc');
  const hooks = JSON.parse(readFileSync(join(root, 'variants/hooks.plugin.json'), 'utf8')).hooks;
  assert.ok(hooks.Stop && hooks.PreToolUse);
  assert.match(readFileSync(join(root, 'variants/mcp.plugin.json'), 'utf8'), /\$\{HELENITE_MCP_URL\}/);
  for (const s of ['helenite-plugins', 'helenite-plugin-creator', 'helenite-apps', 'helenite-app-frameworks', 'helenite-layout', 'helenite-notes', 'helenite-docs', 'helenite-build-workflow', 'helenite-idea']) {
    const md = readFileSync(join(root, 'skills', s, 'SKILL.md'), 'utf8');
    assert.match(md, new RegExp(`^---\\nname: ${s}\\ndescription: .+\\n---`));
  }
  assert.ok(existsSync(join(root, 'prompts/addendum.md')));
  // Default load must not double-register hooks or the MCP server.
  assert.ok(!existsSync(join(root, 'hooks/hooks.json')) && !existsSync(join(root, '.mcp.json')));
  assert.ok(readdirSync(join(root, 'skills')).length === 14);
});

test('content skill and addendum cover the ask and render-check tools', () => {
  const md = readFileSync(join(root, 'skills/helenite-content/SKILL.md'), 'utf8');
  assert.match(md, /^---\nname: helenite-content\ndescription: .*Dataview.*\n---/);
  const addendum = readFileSync(join(root, 'prompts/addendum.md'), 'utf8');
  assert.match(addendum, /mcp__helenite__ask/);
  assert.match(addendum, /vault_capabilities/);
  assert.match(addendum, /note_render_check/);
  assert.match(addendum, /never list options in prose/i);
  assert.match(addendum, /Do not end a turn on an unanswered question/);
});

test('skill descriptions are valid YAML plain scalars', () => {
  for (const s of readdirSync(join(root, 'skills'))) {
    const fm = readFileSync(join(root, 'skills', s, 'SKILL.md'), 'utf8').split('\n---')[0];
    const desc = fm.split('\n').find((l) => l.startsWith('description: ')).slice('description: '.length);
    if (!/^["']/.test(desc)) assert.ok(!desc.includes(': ') && !desc.includes(' #'), `${s}: unquoted description has ': ' or ' #'`);
  }
});

test('plugin creator skill drives the wizard and the design system', () => {
  const dir = join(root, 'skills/helenite-plugin-creator');
  const md = readFileSync(join(dir, 'SKILL.md'), 'utf8');
  assert.match(md, /mcp__helenite__wizard/);
  assert.match(md, /Just me/);
  assert.match(md, /Shareable/);
  for (const ref of md.matchAll(/\]\(([\w-]+\.md)\)/g)) assert.ok(existsSync(join(dir, ref[1])), `missing ${ref[1]}`);
});

test('idea skill recommends a kind, asks a wizard, draws mockups and waits for approval', () => {
  const md = readFileSync(join(root, 'skills/helenite-idea/SKILL.md'), 'utf8');
  assert.match(md, /^---\nname: helenite-idea\ndescription: Use first .*I want to create a sports app in Helenite/);
  assert.match(md, /mcp__helenite__wizard/);
  assert.match(md, /`recommended: true`/);
  assert.match(md, /```json[\s\S]*"recommended": true/);
  assert.match(md, /`mockup`/);
  assert.match(md, /mcp__helenite__ask` and `review`/);
  assert.match(md, /queue_close/);
  assert.match(md, /Build nothing before approval/);
  assert.match(md, /The word "app" does not choose the kind/);
  // It is for any idea: sports is one example in the description, nowhere else.
  assert.doesNotMatch(md.split('\n---\n')[1], /sport/i);
  for (const ref of md.matchAll(/\]\((\.\.\/[\w/-]+\.md)\)/g)) assert.ok(existsSync(join(root, 'skills/helenite-idea', ref[1])), `missing ${ref[1]}`);
  JSON.parse(md.split('```json\n')[1].split('\n```')[0]);

  const addendum = readFileSync(join(root, 'prompts/addendum.md'), 'utf8');
  assert.match(addendum, /Load the skill helenite-idea FIRST/);
  assert.match(addendum, /The word "app" does not pick the kind/);
  assert.doesNotMatch(addendum, /is a project app/);
  for (const s of ['helenite-app-frameworks', 'helenite-plugin-creator', 'helenite-build-workflow']) {
    assert.match(readFileSync(join(root, 'skills', s, 'SKILL.md'), 'utf8'), /helenite-idea/, s);
  }
});

test('a request for an app loads helenite-idea first, which offers a Claude artifact as one kind', () => {
  const addendum = readFileSync(join(root, 'prompts/addendum.md'), 'utf8');
  const rule = addendum.split('\n').find((l) => l.startsWith('- Asked to create or make an app'));
  for (const w of ['in any wording', 'whether or not Helenite is named', 'Load the skill helenite-idea FIRST', '`claude-artifacts`\' `guide`', 'names an artifact', 'another platform']) assert.ok(rule.includes(w), w);
  const md = readFileSync(join(root, 'skills/helenite-idea/SKILL.md'), 'utf8');
  for (const w of ['whether or not Helenite is named', '| **Claude artifact** |', 'only when the `claude-artifacts` tools are there', 'Put online', 'Never drop that need silently']) assert.ok(md.includes(w), w);
  assert.match(md.split('\n---')[0], /claude-artifacts included/);
  const kinds = JSON.parse(md.split('```json\n')[1].split('\n```')[0]).steps[0].fields[0].options;
  assert.deepEqual(kinds.map((o) => o.label), ['Project app', 'Claude artifact', 'Plugin', 'Theme']);
  const build = readFileSync(join(root, 'skills/helenite-app-frameworks/SKILL.md'), 'utf8');
  for (const w of ['--artifact', 'build:artifact', 'publish_files', 'declare_capabilities', 'db_list', 'app_db_write']) assert.ok(build.includes(w), w);
  assert.doesNotMatch(readFileSync(join(root, 'skills/helenite-apps/storage.md'), 'utf8'), /can't be opened from other devices/);
});

test('idea skill hands an approved design to the work queue as an initiative with tasks', () => {
  const md = readFileSync(join(root, 'skills/helenite-idea/SKILL.md'), 'utf8');
  const queue = md.split('### Work queue initiative (default)')[1].split('### Build here now')[0];
  assert.match(queue, /`kind: "initiative"`/);
  assert.match(queue, /\*\*Approved decisions\*\*[\s\S]*\*\*Rules every task follows\*\*/);
  assert.match(queue, /`parent: <initiative id>`, `priority: 3`/);
  assert.match(queue, /a `model`, `blockers`/);
  for (const table of ['Project app task', 'Plugin task', 'Theme task']) {
    assert.match(queue, new RegExp(`\\| ${table} \\| Blocked by \\|[\\s\\S]*?\\| Final check:[^\\n]*\\| every other task \\|`), table);
  }
  assert.match(queue, /Leave it all in Backlog/);
  assert.match(queue, /`Initiative: <id>`/);
  assert.match(queue, /`section: "Changes"`/);
  assert.match(queue, /no app, plugin or theme files/);
});

test('where data goes is one rule in storage.md, which the skills, the apps guide and the Create page link to', () => {
  const extras = join(root, '../..');
  const rule = readFileSync(join(root, 'skills/helenite-apps/storage.md'), 'utf8');
  const head = '| The data is | Keep it in |';
  assert.ok(rule.includes(head));
  for (const w of ['`api.db`', '`api.notes`', '`api.store`', 'a few friends or family', 'Where your data is kept', 'It can be put online to use from a phone', '`src/data/`', 'npm run check:db']) assert.ok(rule.includes(w), w);
  const linking = { 'helenite-idea': '../helenite-apps/storage.md', 'helenite-app-frameworks': '../helenite-apps/storage.md', 'helenite-apps': 'storage.md' };
  for (const [s, link] of Object.entries(linking)) assert.ok(readFileSync(join(root, 'skills', s, 'SKILL.md'), 'utf8').includes(`(${link})`), s);
  const guide = readFileSync(join(extras, 'docs/dev/vault-apps.md'), 'utf8');
  assert.match(guide, /\(\.\.\/\.\.\/packages\/helenite-cc\/skills\/helenite-apps\/storage\.md\)/);
  assert.match(readFileSync(join(extras, 'packages/plugin-studio/src/create/brief.js'), 'utf8'), /skills\/helenite-apps\/storage\.md/);
  // The table is in that file only: a copy would drift.
  const others = [guide, ...readdirSync(join(root, 'skills')).map((s) => readFileSync(join(root, 'skills', s, 'SKILL.md'), 'utf8'))];
  for (const text of others) assert.ok(!text.includes(head));
});

test('the idea wizard asks where the information comes from, and never how it is stored', () => {
  const md = readFileSync(join(root, 'skills/helenite-idea/SKILL.md'), 'utf8');
  const json = md.split('```json\n')[1].split('\n```')[0];
  assert.doesNotMatch(json, /\b(databases?|tables?|hosts?|hosting|scale)\b|vault app/i);
  const { options } = JSON.parse(json).steps.find((s) => s.id === 'source').fields[0];
  assert.deepEqual(options.map((o) => o.label), ['You add it in the app', 'Notes you already have', 'A web service']);
  assert.deepEqual(options.map((o) => !!o.recommended), [true, false, false]);
  assert.match(md, /a section \*\*Where your data is kept\*\*/);
  assert.match(md, /- Where the data is kept: <the sentence from the design note>/);
  assert.match(md, /One per screen in the design\. It adds no migration/);
});

test('apps skill covers multi-page apps, read-only deep links and the app-pages template', () => {
  const md = readFileSync(join(root, 'skills/helenite-apps/SKILL.md'), 'utf8');
  assert.match(md, /## Multi-page apps/);
  assert.match(md, /--template app-pages/);
  assert.match(md, /Deep links are read-only/);
  assert.match(md, /never mark a secret `required: true`/i);
  assert.match(md, /migrate-to-media\.mjs/);
});

test('addendum and helenite-notes steer design review through ask review', () => {
  const addendum = readFileSync(join(root, 'prompts/addendum.md'), 'utf8');
  assert.match(addendum, /mcp__helenite__ask/);
  assert.match(addendum, /`review`/);
  const notes = readFileSync(join(root, 'skills/helenite-notes/SKILL.md'), 'utf8');
  for (const w of ['review', 'sections', 'concept', 'recommended']) assert.ok(notes.includes(w), w);
});

test('agents say which page they opened, and never open a doc before its review', () => {
  const read = (p) => readFileSync(join(root, p), 'utf8');
  const skill = (s) => read(`skills/${s}/SKILL.md`);
  const addendum = read('prompts/addendum.md');
  assert.match(addendum, /Do not open a doc you are about to ask a `review` of/);
  assert.doesNotMatch(addendum, /vault note: workspace_open it/);
  for (const [name, md] of [['addendum', addendum], ...['helenite-content', 'helenite-docs', 'helenite-notes', 'helenite-plugin-creator', 'helenite-plugins'].map((s) => [s, skill(s)])]) {
    assert.match(md, /new ?tab/i, name);
    assert.match(md, /say in your message which page you opened and what to look at/, name);
  }
  const after = skill('helenite-docs').split('## After writing')[1];
  assert.match(after, /Do not open the doc before asking for its `review`/);
  assert.doesNotMatch(after, /^Open the doc/m);
  assert.doesNotMatch(skill('helenite-idea'), /Open it \(`workspace_open`\)/);
  assert.match(skill('helenite-idea'), /Do not open it: the review in step 6 shows it/);
  assert.match(skill('helenite-notes'), /do not open the doc yourself first/);
});

test('docs skill teaches the wireframe and concept blocks, and the addendum points at it', () => {
  const md = readFileSync(join(root, 'skills/helenite-docs/SKILL.md'), 'utf8');
  assert.match(md, /```wireframe\n/);
  assert.match(md, /```concept\n/);
  assert.match(md, /-> Screen name/);
  assert.match(md, /Mermaid/);
  assert.match(md, /no network/i);
  assert.match(md, /vault_capabilities/);
  assert.match(md, /mcp__helenite__ask/);
  assert.match(readFileSync(join(root, 'prompts/addendum.md'), 'utf8'), /load the skill helenite-docs/);
  assert.match(readFileSync(join(root, 'skills/helenite-content/SKILL.md'), 'utf8'), /helenite-docs/);
});

test('agents skill designs from agents_capabilities and proposes with agents_propose', () => {
  const md = readFileSync(join(root, 'skills/helenite-agents/SKILL.md'), 'utf8');
  assert.match(md, /^---\nname: helenite-agents\ndescription: Use when the user wants help designing an agent.*\n---/);
  for (const t of ['agents_capabilities', 'agents_propose', 'agent_run']) assert.ok(md.includes(t), t);
  assert.match(md, /Proposals/);
  assert.match(md, /cannot have triggers/i);
  assert.match(md, /autonomy/);
});

test('ticket skill: valid frontmatter, three modes, and ask mode only reads', () => {
  const md = readFileSync(join(root, 'skills/ticket/SKILL.md'), 'utf8');
  assert.match(md, /^---\nname: ticket\ndescription: .+\nargument-hint: "\[update\|ask\] \[id\] \[text\]"\n---/);
  assert.match(md, /mcp__helenite__queue_new_ticket/);
  const section = (h) => md.split(`## ${h}`)[1].split('\n## ')[0];
  const update = section('Update a ticket');
  assert.match(update, /mcp__helenite__queue_get/);
  assert.match(update, /mcp__helenite__queue_update/);
  // Ask may call only queue_get and queue_list; the writes are named only to forbid them.
  const ask = section('Ask about a ticket');
  const called = [...ask.matchAll(/mcp__helenite__(queue_\w+)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(called)].sort(), ['queue_get', 'queue_list']);
  assert.match(ask, /no `queue_update`, `queue_add`, `queue_close` or any other write/);
});

test('midjourney-prompt skill writes pasteable prompts and never automates Midjourney', () => {
  const md = readFileSync(join(root, 'skills/midjourney-prompt/SKILL.md'), 'utf8');
  assert.match(md, /^---\nname: midjourney-prompt\ndescription: .*Midjourney prompt.*Not for a general image request.*\n---/);
  for (const page of ['32023408776205-Prompt-Basics', '32859204029709-Parameter-List', '32199405667853-Version']) {
    assert.ok(md.includes(`https://docs.midjourney.com/hc/en-us/articles/${page}`), page);
  }
  assert.match(md, /never open, sign in to or submit to Midjourney/);
  assert.match(md, /Never say or imply that an image was generated/);
  const prompts = [...md.matchAll(/```text\n([\s\S]*?)\n```/g)].map((m) => m[1]);
  assert.equal(prompts.length, 2);
  for (const p of prompts) {
    assert.ok(!p.includes('\n'), `more than one line: ${p}`);
    // Description first, then only parameters, with no punctuation in or after them.
    assert.match(p, /^[^-\s](?:(?! --).)*(?: --[a-z]+(?: [\w:]+)?)+$/);
    assert.doesNotMatch(p, /--(?:v|q|oref)\b|::/);
  }
});
