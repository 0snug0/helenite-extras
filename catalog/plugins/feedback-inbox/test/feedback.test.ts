import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { age, parseReport, withFields } from '../src/report';
import { ReportStore } from '../src/store';
import { fileTicket, ticketPrompt } from '../src/ticket';

const BUG = '---\nid: a\nkind: bug\ntitle: "Photo \\"tab\\" is empty"\nseverity: high\nstatus: new\ncreated: 2026-12-01T03:12:47.200Z\nvault: "recipes-1a2b3c"\nsession: "s1"\n---\n# Photo\n\nBody\n';
const FEATURE = '---\nkind: feature\ntitle: "One rating field"\nstatus: new\ncreated: 2026-12-02T00:00:00.000Z\n---\n# One rating field\n';

const dirs: string[] = [];
const folder = (files: Record<string, string>) => {
  const dir = mkdtempSync(join(tmpdir(), 'feedback-inbox-'));
  dirs.push(dir);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
};
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

it('reads a report, one with no severity, and newest first', async () => {
  const [first, second] = await new ReportStore(folder({ 'a.md': BUG, 'b.md': FEATURE, 'notes.txt': 'x' })).list();
  expect(first).toMatchObject({ id: 'b', kind: 'feature', severity: '', state: 'new' });
  expect(second).toMatchObject({ title: 'Photo "tab" is empty', severity: 'high', vault: 'recipes-1a2b3c', session: 's1', body: '# Photo\n\nBody', problem: '' });
});

it('keeps a malformed report readable and never damages it', async () => {
  const open = '---\nkind: bug\nstatus: new\nno end';
  const dir = folder({ '20261201-031247-bug-x.md': open, 'plain.md': '# Just words\n' });
  const store = new ReportStore(dir);
  const [dated, plain] = await store.list();
  expect(dated).toMatchObject({ kind: 'unknown', state: 'new' });
  expect(dated!.problem).toContain('never closed');
  await expect(store.mark(dated!, { status: 'dismissed' })).rejects.toThrow();
  expect(readFileSync(dated!.path, 'utf8')).toBe(open);
  expect(plain).toMatchObject({ title: 'Just words', state: 'new', problem: '' });
  await store.mark(plain!, { status: 'dismissed' });
  expect(readFileSync(plain!.path, 'utf8')).toBe('---\nstatus: dismissed\n---\n# Just words\n');
});

it('an empty or missing folder holds no reports', async () => {
  expect(await new ReportStore(folder({})).list()).toEqual([]);
  expect(await new ReportStore(join(tmpdir(), 'feedback-inbox-none')).list()).toEqual([]);
});

it('marks a report in its frontmatter only, leaving no other file', async () => {
  const dir = folder({ 'a.md': `${BUG}status: body line\n` });
  const store = new ReportStore(dir);
  await store.mark((await store.list())[0]!, { status: 'ticketed', ticket: 'X-7' });
  expect(readFileSync(join(dir, 'a.md'), 'utf8')).toBe(`${BUG.replace('status: new', 'status: ticketed').replace('"s1"\n', '"s1"\nticket: X-7\n')}status: body line\n`);
  expect((await store.list())[0]).toMatchObject({ state: 'ticketed', ticket: 'X-7' });
  expect(readdirSync(dir)).toEqual(['a.md']);
  expect(withFields('---\r\nstatus: new\r\n---\r\nb', { status: 'dismissed' })).toBe('---\r\nstatus: dismissed\r\n---\r\nb');
});

it('files a ticket through the work queue, waiting for a draft', async () => {
  const newTicket = vi.fn(async () => ({ ids: [], later: Promise.resolve(['X-1', 'X-2']) }));
  const prompt = ticketPrompt(parseReport('a', '/f/a.md', BUG), 'recipes');
  expect(prompt).toContain('check that the problem still happens');
  expect(await fileTicket({ newTicket }, prompt)).toBe('X-1');
  expect(newTicket).toHaveBeenCalledWith(undefined, prompt, undefined, true);
});

it('refuses anything else the work queue answers', async () => {
  await expect(fileTicket(undefined, 'p')).rejects.toThrow('Turn on');
  await expect(fileTicket({ newTicket: async () => null }, 'p')).rejects.toThrow('not filed');
  await expect(fileTicket({ newTicket: async () => 'X-1' }, 'p')).rejects.toThrow('changed');
  await expect(fileTicket({ newTicket: async () => ({ ids: [], later: Promise.resolve([]) }) }, 'p')).rejects.toThrow('not filed');
});

it('says how old a report is', () => {
  const day = 86_400_000;
  expect([0, 2, 8, 90].map((d) => age(1, 1 + d * day))).toEqual(['today', '2d', '1w', '3mo']);
});
