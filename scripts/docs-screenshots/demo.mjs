// The made-up vault every picture is taken in. Nothing here comes from a real person or project.
import { chmodSync, cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { paths } from './app.mjs';

const write = (root, file, text) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), typeof text === 'string' ? text : `${JSON.stringify(text, null, 2)}\n`);
};

const notes = {
  'Welcome.md': `# Welcome to Field Notes

Field Notes is where the garden project lives.

- Start with the [[Projects/Spring planting|spring planting plan]].
- Today's work goes in the [[Journal/Monday|journal]].
- Seed stock is in \`Data/seeds.yaml\`.

> [!tip] Tip
> Press \`Cmd+O\` to jump to any note.
`,
  'Projects/Spring planting.md': `---
status: in progress
due: 2027-03-15
tags: [garden, plan]
beds: 6
---

# Spring planting

Six raised beds, planted in two rounds. See [[Projects/Soil]] before the first round.

## First round

- [x] Order seeds
- [ ] Start tomatoes indoors
- [ ] Turn the compost

## Second round

| Bed | Crop | Sow |
| --- | --- | --- |
| 1 | Peas | March |
| 2 | Lettuce | April |
| 3 | Beans | May |
`,
  'Projects/Soil.md': `# Soil

Beds 1 to 3 need lime. Add compost two weeks before sowing.
`,
  'Journal/Monday.md': `# Monday

Turned the north bed. Frost forecast for Thursday, so the seedlings stay in.
`,
  'Data/seeds.yaml': `seeds:
  - name: Sugar snap pea
    packets: 3
    sow: March
  - name: Butterhead lettuce
    packets: 5
    sow: April
  - name: Runner bean
    packets: 2
    sow: May
`,
};

const ask = (block) => `${'`'.repeat(3)}helenite-ask\n${JSON.stringify({ v: 1, status: 'pending', created: '2027-03-02T09:00:00Z', answer: null, ...block }, null, 2)}\n${'`'.repeat(3)}\n`;

notes['Sessions/Permission.md'] = ask({
  id: 'demo-permission', kind: 'permission', tool: 'Bash',
  request: { tool: 'Bash', description: 'Push the planting plan to the shared repository', input: 'git push origin main', grants: true, always_allowed_offered: true, always_label: 'Always allow git push' },
});

notes['Designs/Watering reminders.md'] = `# Watering reminders

A small app that says which beds to water today.

## Today screen

One row per bed, with when it was last watered.

## Reminders

A notice at 7 in the morning, only on dry days.

## Data

One note per bed, with the last watering date as a property.
`;

notes['Sessions/Design review.md'] = ask({
  id: 'demo-review', kind: 'review', tool: 'ask',
  review: {
    doc: 'Designs/Watering reminders.md',
    summary: 'Three parts to approve before building.',
    sections: [
      { heading: 'Today screen', summary: 'One row per bed, the driest first.' },
      { heading: 'Reminders', summary: 'A morning notice, skipped on rainy days.', options: [{ label: 'Morning notice', recommended: true }, { label: 'No notices', description: 'Only the screen.' }] },
      { heading: 'Data', summary: 'The date lives in each bed note.' },
    ],
  },
});

const block = (lang, text) => `${'`'.repeat(3)}${lang}\n${text}\n${'`'.repeat(3)}`;

notes['Designs/Seed tracker.md'] = `# Seed tracker

${block('wireframe', `screen Seeds
  header Seeds | [*Add seed]
  list
    Sugar snap pea: 3 packets
    Butterhead lettuce: 5 packets`)}

${block('concept', `title: Filter as you type
height: 130
<input id="q" placeholder="Filter seeds">
<ul id="list"><li>Sugar snap pea</li><li>Butterhead lettuce</li><li>Runner bean</li></ul>
<script>
  q.oninput = () => { for (const li of list.children) li.hidden = !li.textContent.toLowerCase().includes(q.value.toLowerCase()); };
</script>`)}

${block('mockup', `title: The list in the app's look
width: 360
height: 130
<div class="hel-page">
  <div class="hel-list-row"><div class="hel-list-row-title">Sugar snap pea</div><div class="hel-list-row-meta">3 packets</div></div>
  <div class="hel-list-row"><div class="hel-list-row-title">Butterhead lettuce</div><div class="hel-list-row-meta">5 packets</div></div>
</div>`)}
`;

// A DataviewJS view, so "Import Obsidian vault" has something to convert.
notes['.obsidian/app.json'] = '{}\n';
notes['_scripts/reading-list/view.js'] = `const books = dv.pages('"Books"');
dv.table(['Book', 'Rating'], books.map((b) => [b.file.link, b.rating]));
`;
notes['Reading list.md'] = `# Reading list\n\n${block('dataviewjs', 'await dv.view("_scripts/reading-list");')}\n`;

notes['.helenite/plugins/word-goal/manifest.json'] = `${JSON.stringify({ id: 'word-goal', name: 'Word Goal', version: '1.2.0', minAppVersion: '1.0.0', description: 'Shows how far today\'s note is from a word goal.', author: 'A demo author', isDesktopOnly: false }, null, 2)}\n`;
notes['.helenite/plugins/word-goal/main.js'] = `const { Plugin } = require('obsidian');\nmodule.exports = class extends Plugin { onload() {} };\n`;

const agents = {};
const agent = (id, purpose, extra) => `---
helenite: agent
id: ${id}
purpose: ${purpose}
runsOn: claude
model: haiku
effort: low
permissionMode: manual
may: []
tools:
  allow: []
  deny: []
autonomy: ask
${extra}---
Read the planting notes and say what needs doing today.
`;

agents['Garden helper'] = agent('garden-helper', 'Sums up what the garden needs each morning.', `triggers:
  - on: schedule
    at: "07:00"
  - on: vault.file
    glob: Journal/**
    event: create
`);
agents['Seed clerk'] = agent('seed-clerk', 'Keeps the seed list in order.', '');

// A small app with things the design check finds: a hand-rolled Back button and a fixed colour.
notes['Apps/Almanac/app.md'] = `---
id: almanac
name: Almanac
version: 0.1.0
entry: view.js
---

Sowing dates at a glance.
`;
notes['Apps/Almanac/view.js'] = `const back = document.createElement('button');
back.textContent = 'Back';
back.style.color = '#ff0000';
back.style.padding = '7px';
document.body.append(back);
`;
notes['Apps/Almanac/view.css'] = '.row { color: #333333; margin: 13px; }\n';

/** A `claude` that only answers `--version`, so the setup wizard and settings list Claude Code. */
function fakeClaude(bin) {
  write(bin, 'claude', '#!/bin/sh\necho "2.1.0 (Claude Code)"\n');
  chmodSync(join(bin, 'claude'), 0o755);
}

export function makeDemo(work) {
  const p = paths(work);
  for (const [file, text] of Object.entries(notes)) write(p.vault, file, text);
  write(p.vault, '.helenite/config.json', { appearance: { theme: 'obsidian' } });
  write(p.vault, '.helenite/app.json', { livePreview: true, defaultViewMode: 'source' });
  // Agents are kept in the home vault.
  for (const [name, text] of Object.entries(agents)) write(p.home, `.helenite/Agents/${name}.md`, text);
  write(p.home, '.helenite/config.json', { appearance: { theme: 'obsidian' } });
  // The repository's own apps (run `pnpm build` first): their permission prompt and pages are in the pictures.
  for (const app of ['Community Hub', 'Design System', 'Plugin Studio']) {
    const from = fileURLToPath(new URL(`../../Apps/${app}`, import.meta.url));
    if (existsSync(join(from, 'view.js'))) cpSync(from, join(p.vault, 'Apps', app), { recursive: true });
  }
  fakeClaude(p.bin);
  return p;
}
