// Loads the built plugin (`pnpm test` here builds it first) into a real Helenite App under jsdom: merge, the summary,
// the review view with Back and Forward, and the settings tab. Runs only where the app's runtime is (see vitest.config.ts).
import { cpSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { makeApp, tick } from '@app/plugins/core-build/test/harness';

const until = <T>(check: () => T) => vi.waitFor(check, { timeout: 10000, interval: 10 });
const ID = 'helenite-meeting-merge';

const CAL = `---
Type: Meeting
Event-id: evt-100
Date: 2026-03-04
Start: "09:00"
Attendees:
  - "[[Jane Roe]]"
---
# Acme Corp - Demo

### Agenda
- Intros

### Notes
- They run 40 clusters

### Zoom Notes
<!-- BEGIN ZOOM NOTES -->
## Key Outcomes
- The customer agreed to a two-week pilot.

## Action Items
- [ ] Jane to send the pilot plan
<!-- END ZOOM NOTES -->
`;

const LOCAL = `---
Type: Meeting
Event-id: ""
Date: 2026-03-04
Attendees:
  - "[[Lee Park]]"
---
# Acme <> Corp - Demo

### Notes
- Security team joins next call

### Local Summary
<!-- BEGIN LOCAL SUMMARY (do not edit) -->
## Key Outcomes
- The customer agreed to a two week pilot
- Security review needed

## Action Items
- [ ] Jane to send the pilot plan.
<!-- END LOCAL SUMMARY -->

### Follow ups
- Send pricing
`;

const FILES = {
  'Meetings/20260304-Acme __ Corp - Demo.md': CAL,
  'Meetings/20260304-Acme <> Corp - Demo.md': LOCAL,
  'Meetings/20260304-Globex sync.md': '---\nType: Meeting\nDate: 2026-03-04\nStart: "15:00"\n---\n',
  'People/Lee Park.md': 'Met at [[20260304-Acme <> Corp - Demo|the demo]].\n',
};

let current: any;
afterEach(async () => {
  await current?.app.plugins.disablePlugin(ID);
  current = undefined;
});

async function setup() {
  const { app, vaultPath } = await makeApp(FILES);
  cpSync(join(__dirname, '../dist'), join(vaultPath, (app as any).vault.configDir, 'plugins', ID), { recursive: true });
  await (app as any).plugins.loadManifests();
  await (app as any).plugins.enablePlugin(ID);
  const plugin: any = (app as any).plugins.getPlugin(ID);
  expect(plugin).toBeTruthy();
  (app.workspace as any).triggerLayoutReady?.();
  current = { app };
  const disk = (p: string) => readFileSync(join(vaultPath, p), 'utf8');
  const has = (p: string) => existsSync(join(vaultPath, p));
  // Wait for the metadata cache to read the notes' properties.
  await until(() => expect(plugin.meetingNotes()).toHaveLength(3));
  await until(() => expect((app as any).metadataCache.resolvedLinks['People/Lee Park.md']?.['Meetings/20260304-Acme <> Corp - Demo.md']).toBe(1));
  return { app: app as any, plugin, disk, has };
}

it('finds the pair, merges it into the note with the event id and combines the summaries', async () => {
  const { plugin, disk, has } = await setup();
  const pairs = await plugin.findDuplicates();
  expect(pairs).toHaveLength(1);
  expect(pairs[0]).toMatchObject({ reason: 'title', survivor: 'Meetings/20260304-Acme __ Corp - Demo.md', blocks: [['LOCAL SUMMARY'], ['ZOOM NOTES']] });

  const r = await plugin.merge(pairs[0].a, pairs[0].b);
  expect(r).toEqual({ survivor: 'Meetings/20260304-Acme __ Corp - Demo.md', removed: 'Meetings/20260304-Acme <> Corp - Demo.md', linksUpdated: ['People/Lee Park.md'] });
  expect(has('Meetings/20260304-Acme <> Corp - Demo.md')).toBe(false);
  expect(disk('People/Lee Park.md')).toBe('Met at [[20260304-Acme __ Corp - Demo|the demo]].\n');

  const text = disk('Meetings/20260304-Acme __ Corp - Demo.md');
  for (const line of ['- Intros', '- They run 40 clusters', '- Security team joins next call', '- Send pricing', '- Security review needed']) expect(text).toContain(line);
  expect(text).toMatch(/Attendees:\n\s+- "?\[\[Jane Roe\]\]"?\n\s+- "?\[\[Lee Park\]\]"?/);
  expect(text).toContain('Event-id: evt-100');
  expect(text).toMatch(/# Acme Corp - Demo\n\n### Summary\n<!-- BEGIN MEETING SUMMARY -->\n\*Combined from Zoom Notes and Local Summary\.\*/);
  expect(text.match(/Jane to send the pilot plan/g)).toHaveLength(3); // once in each source, once in the summary
  expect(text).toMatch(/Summary-Hash: "?[0-9a-f]{8}"?/);
  expect(await plugin.findDuplicates()).toEqual([]);
});

it('keeps a pair separate and does not offer it again', async () => {
  const { plugin, disk } = await setup();
  await plugin.keepSeparate('Meetings/20260304-Acme __ Corp - Demo.md', 'Meetings/20260304-Acme <> Corp - Demo.md');
  expect(disk('Meetings/20260304-Acme __ Corp - Demo.md')).toContain('Merge-Kept:');
  await until(async () => expect(await plugin.findDuplicates()).toEqual([]));
});

it('the review view lists the pair and walks to it and back with Back and Forward', async () => {
  const { app, plugin } = await setup();
  await plugin.openReview(false);
  const leaf = app.workspace.getLeavesOfType('meeting-merge-review')[0];
  // The view may be a new instance after a step, so look it up each time.
  const root = (): HTMLElement => leaf.view.contentEl;
  await until(() => expect(root().querySelectorAll('.hel-table-row')).toHaveLength(1));
  expect(root().textContent).toContain('Titles 100% alike');
  (root().querySelector('.hel-table-row') as HTMLElement).click();
  await until(() => expect(root().querySelectorAll('.hel-card')).toHaveLength(2));
  expect(leaf.view.getState()).toEqual({ a: 'Meetings/20260304-Acme <> Corp - Demo.md', b: 'Meetings/20260304-Acme __ Corp - Demo.md' });
  // The step is recorded once the leaf has finished changing state.
  await until(() => expect(leaf.history.backHistory).toHaveLength(1));
  await leaf.history.back();
  await until(() => expect(root().querySelectorAll('.hel-table-row')).toHaveLength(1));
  expect(leaf.view.getState()).toEqual({});
  await leaf.history.forward();
  await until(() => expect(root().querySelectorAll('.hel-card')).toHaveLength(2));
  await tick(10);
});

it('the settings tab has its sections', async () => {
  const { app, plugin } = await setup();
  const tab = app.setting.pluginTabs.find((t: any) => t.plugin === plugin);
  tab.display();
  const text = tab.containerEl.textContent;
  for (const s of ['Meetings', 'Matching', 'Combined summary', 'Reset', 'Property names']) expect(text).toContain(s);
});

it('combines the summaries shortly after a meeting note gets a second source', async () => {
  const { app, disk } = await setup();
  const path = 'Meetings/20260310-Weekly.md';
  const file = await app.vault.create(path, '---\nType: Meeting\nDate: 2026-03-10\n---\n### Zoom Notes\n<!-- BEGIN ZOOM NOTES -->\n- Ship it\n<!-- END ZOOM NOTES -->\n');
  await tick(50);
  await app.vault.process(file, (t: string) => `${t}\n### Local Summary\n<!-- BEGIN LOCAL SUMMARY -->\n- Ship it.\n- Write the notes\n<!-- END LOCAL SUMMARY -->\n`);
  await until(() => expect(disk(path)).toContain('<!-- BEGIN MEETING SUMMARY -->\n*Combined from Zoom Notes and Local Summary.*\n\n- Ship it.\n- Write the notes\n<!-- END MEETING SUMMARY -->'));
  await until(() => expect(disk(path)).toMatch(/Summary-Sources:\n\s+- ZOOM NOTES\n\s+- LOCAL SUMMARY/));
});

it('merges and keeps separate only meeting notes, and merges only a pair it finds', async () => {
  const { plugin, has } = await setup();
  const acme = 'Meetings/20260304-Acme __ Corp - Demo.md';
  await expect(plugin.merge(acme, 'People/Lee Park.md')).rejects.toThrow(/not a meeting note/);
  await expect(plugin.merge(acme, 'Meetings/20260304-Globex sync.md')).rejects.toThrow(/not a duplicate pair/);
  await expect(plugin.keepSeparate(acme, 'People/Lee Park.md')).rejects.toThrow(/not a meeting note/);
  expect(has('People/Lee Park.md') && has('Meetings/20260304-Globex sync.md')).toBe(true);
});

it('leaves the other note in place when another writer replaced the kept note during the merge', async () => {
  const { app, plugin, disk, has } = await setup();
  const survivor = 'Meetings/20260304-Acme __ Corp - Demo.md';
  const loser = 'Meetings/20260304-Acme <> Corp - Demo.md';
  const fm = app.fileManager;
  const original = fm.processFrontMatter.bind(fm);
  fm.processFrontMatter = async (file: any, fn: any) => {
    await original(file, fn);
    if (file.path === survivor) await app.vault.modify(file, CAL); // a sync tool writes its own copy over the merge
  };
  await expect(plugin.merge(survivor, loser)).rejects.toThrow(/changed while merging/);
  expect(has(loser)).toBe(true);
  expect(disk(loser)).toBe(LOCAL);
});
