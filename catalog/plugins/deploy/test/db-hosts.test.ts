// What the two hosts ask of their tools, with stand-ins for `wrangler` and `supabase`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { DbHost, Hosted } from '../src/db/host';
import { holder } from '../src/db/keys';

vi.mock('page:cloudflare-worker.js', () => ({ default: '' }));
vi.mock('page:db-worker.js', () => ({ default: '/* the gateway */' }));
vi.mock('page:db-function.js', () => ({ default: '/* the gateway */' }));
const { cloudflareDb } = await import('../src/db/cloudflare');
const { supabaseDb, FRESH } = await import('../src/db/supabase');

const REF = 'abcdefghijklmnopqrst';
const ACCOUNT = 'a'.repeat(32);
const env = { ...process.env };
let root: string;
let file: string;
let answered: number;
const cloud = () => JSON.parse(fs.readFileSync(file, 'utf8'));
const set = (change: (s: any) => void) => { const s = cloud(); change(s); fs.writeFileSync(file, JSON.stringify(s)); };
const saved = async () => {};
const record = (more: Partial<Hosted> = {}): Hosted => ({ app: 'reading-list', appName: 'Reading List', host: 'cloudflare', account: 'sam@x.example', project: ACCOUNT, place: 'Rivera', name: 'helenite-reading-list', address: '', keys: [], state: 'making', made: {}, ...more });

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-hosts-'));
  for (const tool of ['wrangler', 'supabase']) fs.symlinkSync(fileURLToPath(new URL(`./fake-${tool}.mjs`, import.meta.url)), path.join(root, tool));
  file = path.join(root, 'cloud.json');
  fs.writeFileSync(file, JSON.stringify({
    calls: [], email: 'sam@x.example', accounts: [{ id: ACCOUNT, name: 'Rivera' }], workers: {}, domains: {}, d1: { mine: { id: 'x', applied: [] } }, secrets: {},
    version: '3.8.0', supabase: 'sam@x.example', orgs: [{ id: 'org', name: 'Rivera' }], projects: [{ id: REF, ref: REF, name: 'rivera-home', status: 'ACTIVE_HEALTHY' }], functions: { mine: 'x' },
  }));
  process.env = { ...env, PATH: `${root}:${path.dirname(process.execPath)}:/usr/bin:/bin`, FAKE_CLOUDFLARE: file, FAKE_CLOUD: file, FAKE_POSTGRES: 'http://127.0.0.1:1' };
  answered = 406;
});
afterEach(() => {
  process.env = env;
  fs.rmSync(root, { recursive: true, force: true });
});
const supabase = (): DbHost => supabaseDb({ state: async () => ({ state: 'ready', account: 'sam@x.example' }), newProject: { check: () => null } as any }, { ask: async () => ({ status: answered }) as any, sleep: async () => {} });

test('Cloudflare: a database and a Worker with the gateway in it, the list as a secret, and only those deleted', async () => {
  const h = record();
  await cloudflareDb.look(h);
  await cloudflareDb.make(h, saved, () => {});
  expect(h.address).toBe('https://helenite-reading-list.rivera.workers.dev');
  const w = cloud().workers[h.name];
  expect(w.script).toBe('/* the gateway */');
  expect(w.config).toMatchObject({ vars: { APP: 'reading-list' }, d1_databases: [{ binding: 'DB', database_name: h.name, database_id: `id-of-${h.name}` }], preview_urls: false });
  h.keys = [holder('Mac', 'the-key', true)];
  await cloudflareDb.setKeys(h);
  expect(cloud().secrets.KEYS).toMatch(/^kept/);
  // Again, as after a failure: nothing is made twice.
  await cloudflareDb.look(h);
  await cloudflareDb.make(h, saved, () => {});
  expect(cloud().calls.filter((c: string) => c.startsWith('wrangler d1 create'))).toHaveLength(1);
  expect(JSON.stringify(cloud())).not.toContain('the-key');
  await cloudflareDb.remove(h, saved);
  expect([Object.keys(cloud().d1), Object.keys(cloud().workers), h.made]).toEqual([['mine'], [], {}]);
});

test('Cloudflare: a database or a Worker of that name that is not ours is refused, and nothing is made', async () => {
  set((s) => (s.d1['helenite-reading-list'] = { id: 'theirs', applied: [] }));
  await expect(cloudflareDb.look(record())).rejects.toThrow('did not make');
  set((s) => (delete s.d1['helenite-reading-list'], (s.workers['helenite-reading-list'] = {})));
  await expect(cloudflareDb.look(record())).rejects.toThrow('did not make');
  expect(cloud().calls.filter((c: string) => /create|deploy|delete/.test(c))).toEqual([]);
});

test('Cloudflare: another account than the one it is in is not touched', async () => {
  set((s) => (s.accounts = [{ id: 'b'.repeat(32), name: 'Work' }]));
  await expect(cloudflareDb.remove(record({ made: { database: 'yes', worker: 'yes' } }), saved)).rejects.toThrow('does not reach the Cloudflare account');
});

test('Cloudflare: the rows a move writes count the indexes too', () => {
  // A row, the index behind its id, and one more.
  expect(cloudflareDb.written([{ rows: 412, indexes: 1 }, { rows: 96, indexes: 1 }])).toBe(1_524);
  expect(cloudflareDb.tooMuch(150_000, 1)).toMatch(/only on the paid plan/);
  expect(cloudflareDb.tooMuch(1_524, 1)).toBeNull();
});

test('Supabase: the function, then its list in a secret of its own, and a new version so the list counts at once', async () => {
  const h = record({ host: 'supabase', project: REF });
  const host = supabase();
  await host.make(h, saved, () => {});
  expect(h.address).toBe(`https://${REF}.supabase.co/functions/v1/helenite-reading-list`);
  expect(cloud().functions[h.name]).toContain('const HELENITE_APP = "reading-list";\nconst HELENITE_KEYS = "HELENITE_READING_LIST_KEYS";');
  h.keys = [holder('Zoë', 'the-key', true)];
  await host.setKeys(h);
  expect(JSON.parse(Buffer.from(cloud().secrets.HELENITE_READING_LIST_KEYS, 'base64').toString())).toEqual([{ name: 'Zoë', sha256: h.keys[0]!.sha256, owner: true }]);
  expect(cloud().calls.at(-1)).toMatch(/^supabase functions deploy/);
  set((s) => (s.failSecret = true));
  await expect(host.setKeys(h)).rejects.toThrow(/^Supabase did not take the list/);
});

test('Supabase: a function of that name that is not ours is refused', async () => {
  set((s) => (s.functions['helenite-reading-list'] = 'theirs'));
  await expect(supabase().look(record({ host: 'supabase', project: REF }))).rejects.toThrow('did not make');
});

test('Supabase: tables its own API shows stop the move', async () => {
  const h = record({ host: 'supabase', project: REF });
  await supabase().checkClosed!(h, ['books']);
  answered = 200;
  await expect(supabase().checkClosed!(h, ['books'])).rejects.toThrow('No rows were sent');
});

test('Supabase: a new project is made once, also when the first try stopped', async () => {
  const h = record({ host: 'supabase', project: FRESH });
  set((s) => (s.fail = 'functions deploy'));
  await expect(supabase().make(h, saved, () => {})).rejects.toThrow();
  expect(h.project).toBe('newprojectrefabcdefg');
  set((s) => (s.fail = null));
  await supabase().make(h, saved, () => {});
  expect(cloud().projects).toHaveLength(2);
});

test('Supabase: a paused project says so', async () => {
  set((s) => (s.projects[0].status = 'INACTIVE'));
  await expect(supabase().look(record({ host: 'supabase', project: REF }))).rejects.toThrow(/is paused\. Resume it/);
});
