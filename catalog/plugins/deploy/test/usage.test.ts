// What an account used today, against the stand-ins for Wrangler and Cloudflare's statistics.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCOUNT, cloud, set, t } from './cloudflare-stage';
import { calls } from '../src/calls';
import { useLine } from '../src/lines';
import type { Online } from '../src/providers/types';

const NOON = Date.parse('2026-12-31T12:00:00Z');
const MEDIA = { id: 'media-sync', source: { kind: 'worker', folder: 'Apps/Media', id: 'media', name: 'Media' }, provider: 'cloudflare', account: 'Sam@x.example', project: ACCOUNT, people: null, url: 'https://media-sync.rivera.workers.dev', made: { worker: 'found', 'd1:media-db': 'found', 'd1:media-sync': 'found' }, marks: {}, at: 1 } as Online;
const TRIPS = { id: 'trips', source: { kind: 'app', folder: 'Apps/Trips', id: 'trips', name: 'Trips' }, provider: 'cloudflare', account: 'Sam@x.example', project: ACCOUNT, people: ['ana@x.example'], url: 'https://trips.rivera.workers.dev', made: {}, marks: {}, at: 1 } as Online;
const db = (databaseId: string, rowsWritten: number, rowsRead: number) => ({ dimensions: { databaseId }, sum: { rowsWritten, rowsRead } });
const worker = (scriptName: string, requests: number) => ({ dimensions: { scriptName }, sum: { requests } });
const line = (o: Online, compact = false) => useLine(t.deploys.usage.of(o)!, o.source.name, Date.now(), compact);
const everyFile = (dir: string): string => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !e.parentPath.includes('.bin')).map((e) => fs.readFileSync(path.join(e.parentPath, e.name), 'utf8')).join('\n');
// Once for the file: the stage puts a plain object in place of `process.env` after each test, which sets no time zone.
process.env.TZ = 'America/Los_Angeles';

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOON });
  set((s) => (s.d1 = { 'media-db': { id: 'd-1' }, 'media-sync': { id: 'd-2' }, trips: { id: 'd-3' } }));
  t.statistics = { [ACCOUNT]: { databases: [db('d-1', 78_100, 471_000), db('d-2', 1_400, 487_000), db('d-3', 1_900, 24_000)], workers: [worker('media-sync', 3_900), worker('trips', 310)] } };
  await t.deploys.state.add(structuredClone(MEDIA));
  await t.deploys.state.add(structuredClone(TRIPS));
});
afterEach(() => void vi.useRealTimers());

describe('two apps in one account', () => {
  it('asks once, and says the account’s use and each app’s share', async () => {
    await t.deploys.usage.refresh();
    expect(t.asked).toHaveLength(1);
    expect(t.asked[0]!.body.variables).toEqual({ account: ACCOUNT, day: '2026-12-31', from: '2026-12-31T00:00:00Z' });
    expect(line(MEDIA)).toEqual({ layout: 'inline', label: 'Row writes today', text: '81,400 of 100,000 free · 79,500 by Media · resets 16:00', value: 81, tone: 'warning' });
    expect(line(TRIPS).text).toBe('81,400 of 100,000 free · 1,900 by Trips · resets 16:00');
    expect(line(TRIPS, true)).toMatchObject({ label: 'Row writes', text: '81% · resets 16:00' });
    expect(t.deploys.usage.account(ACCOUNT)!.limits.map((l) => [l.id, l.used, l.by[0]!.name])).toEqual([['rows-written', 81_400, 'media-db'], ['rows-read', 982_000, 'media-sync'], ['requests', 4_210, 'media-sync']]);
  });

  it('counts a database Deploy moved for the app', async () => {
    t.deploys.state.databases.push({ app: 'trips', appName: 'Trips', host: 'cloudflare', account: '', project: ACCOUNT, place: '', name: 'helenite-trips', address: '', keys: [], state: 'live', made: {} });
    set((s) => (s.d1['helenite-trips'] = { id: 'd-4' }));
    (t.statistics as any)[ACCOUNT].databases.push(db('d-4', 100, 0));
    await t.deploys.usage.refresh();
    expect(t.deploys.usage.of(TRIPS)!.mine['rows-written']).toBe(2_000);
  });

  it('counts a database that is deleted, and does not ask for its name again', async () => {
    (t.statistics as any)[ACCOUNT].databases.push(db('gone', 20_000, 0));
    await t.deploys.usage.refresh();
    await t.deploys.usage.refresh({ force: true });
    expect(line(MEDIA)).toMatchObject({ text: 'used up until 16:00 · 79,500 by Media', value: 100, tone: 'danger' });
    expect(cloud().calls.filter((c: string) => c.startsWith('wrangler d1 list'))).toHaveLength(1);
  });

  it('asks again only after a while, unless it has to', async () => {
    await t.deploys.usage.refresh();
    await t.deploys.usage.refresh();
    expect(t.asked).toHaveLength(1);
    await Promise.all([t.deploys.usage.refresh({ force: true }), t.deploys.usage.refresh({ force: true })]);
    expect(t.asked).toHaveLength(2);
  });
});

it('starts again at midnight UTC', async () => {
  vi.setSystemTime(Date.parse('2026-12-31T23:59:50Z'));
  await t.deploys.usage.refresh();
  expect(line(MEDIA).value).toBe(81);
  vi.setSystemTime(Date.parse('2027-01-01T00:00:05Z'));
  expect(line(MEDIA)).toMatchObject({ label: 'Use today', text: 'reading…' });
  await t.deploys.usage.refresh();
  expect(t.asked[1]!.body.variables.day).toBe('2027-01-01');
});

it('has no limit on the paid plan, which is kept', async () => {
  await t.deploys.usage.refresh();
  await t.deploys.usage.setPlan(ACCOUNT, 'paid');
  expect(line(MEDIA)).toEqual({ layout: 'inline', label: 'Row writes today', text: '81,400 · 79,500 by Media' });
  expect(line(MEDIA, true)).toMatchObject({ label: 'Row writes today', text: '81,400' });
  expect(JSON.parse(fs.readFileSync(path.join(t.root, '.helenite/deploy.json'), 'utf8')).plans).toEqual({ [ACCOUNT]: 'paid' });
  await t.deploys.usage.setPlan(ACCOUNT, 'free');
  expect(JSON.parse(fs.readFileSync(path.join(t.root, '.helenite/deploy.json'), 'utf8')).plans).toBeUndefined();
});

describe('when it cannot be read', () => {
  it.each([
    ['signed out', () => set((s) => (s.email = '')), 'Wrangler is signed out. Run: wrangler login'],
    ['an old Wrangler', () => set((s) => (s.oldWrangler = true)), 'Wrangler is too old to read the use. Run: npm install -g wrangler@latest'],
    ['an answer without a sign-in', () => set((s) => (s.oddToken = true)), 'Wrangler did not give its sign-in. Run: wrangler login'],
    ['another account', () => void (t.statistics = {}), 'Wrangler’s sign-in does not reach this Cloudflare account. Sign in to that one with: wrangler login'],
    ['no connection', () => void (t.statistics = 'getaddrinfo ENOTFOUND'), 'Cloudflare could not be reached.'],
  ])('says what helps: %s', async (_, change, why) => {
    change();
    await t.deploys.usage.refresh();
    expect(t.deploys.usage.account(ACCOUNT)).toMatchObject({ error: why, limits: [] });
    expect(line(MEDIA)).toMatchObject({ label: 'Use today', text: 'could not be read' });
  });

  it('keeps the last numbers, with their time', async () => {
    await t.deploys.usage.refresh();
    vi.setSystemTime(NOON + 3_600_000);
    t.statistics = 'offline';
    await t.deploys.usage.refresh();
    expect(line(MEDIA)).toMatchObject({ value: 81, text: '81,400 of 100,000 free · 79,500 by Media · resets 16:00 · read at 04:00' });
  });
});

it('leaves the sign-in in no file, log or answer', async () => {
  const said: unknown[] = [];
  for (const m of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, m).mockImplementation((...a) => void said.push(a));
  await t.deploys.usage.refresh();
  t.statistics = {};
  await t.deploys.usage.refresh({ force: true });
  expect(t.asked[0]!.headers.authorization).toContain('WRANGLERS-SIGN-IN');
  const answer = await calls(() => t.deploys, () => {}).online();
  expect(everyFile(t.root) + JSON.stringify([said, answer, t.deploys.usage.account(ACCOUNT)])).not.toContain('WRANGLERS-SIGN-IN');
  vi.restoreAllMocks();
});

it('answers an app without emails or accounts', async () => {
  await t.deploys.usage.refresh();
  const { online } = calls(() => t.deploys, () => {});
  const [media, ...more] = await online({ app: 'media' });
  expect(more).toEqual([]);
  expect(media).toMatchObject({ id: 'media', name: 'Media', url: MEDIA.url, usage: { plan: 'free', resets: '2027-01-01T00:00:00.000Z', limits: [{ id: 'rows-written', used: 81_400, free: 100_000, byApp: 79_500 }, {}, {}] }, lines: [{ label: 'Row writes today' }] });
  expect(JSON.stringify(await online())).not.toMatch(new RegExp(`@x\\.example|${ACCOUNT}`));
});
