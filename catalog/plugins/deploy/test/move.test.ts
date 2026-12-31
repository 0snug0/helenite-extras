import fs from 'node:fs';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { callOnce } from '../src/db/client';
import { readCode } from '../src/db/keys';
import { APP } from './db-stage';
import { stage } from './move-stage';

let t: Awaited<ReturnType<typeof stage>>;
beforeEach(async () => { t = await stage(); });
afterEach(() => t.end());
const at = () => (t.helenite.target.at === 'here' ? 'here' : t.helenite.target.host);
const titles = (m: { steps: { id: string; state: string }[] }) => m.steps.map((s) => `${s.id} ${s.state}`);

test('here, to Cloudflare, to Supabase and back: every value is the same, and each old one is closed and kept', async () => {
  t.end();
  t = await stage(2_500);
  const before = await t.helenite.rows();
  expect(before.books).toHaveLength(2_500);
  for (const to of ['cloudflare', 'supabase', 'here'] as const) {
    const m = await t.move(to);
    expect(m.error).toBe('');
    expect(at()).toBe(to);
    expect(await t.helenite.rows()).toEqual(before);
  }
  expect(t.state.databases.map((d) => [d.host, d.state, d.keys.length])).toEqual([['cloudflare', 'old', 1], ['supabase', 'old', 1]]);
  expect((await t.cloudflare.store.meta()).phase).toBe('closed');
  expect((await t.supabase.store.meta()).phase).toBe('closed');
  // The copy left at a host is replaced by a later move there.
  expect((await t.databases.plan({ app: APP, to: 'cloudflare', place: 'acc' })).replaces).toBe(true);
  expect((await t.move('cloudflare')).state).toBe('done');
  expect(await t.helenite.rows()).toEqual(before);
}, 60_000);

test('no key is in the record', async () => {
  await t.move('cloudflare');
  const { key } = t.helenite.target as { key: string };
  expect(key.length).toBeGreaterThan(40);
  expect(t.saved.join()).not.toContain(key);
});

const wait = { times: undefined };
test.each([
  ['make', () => { t.cloudflare.fail = { op: 'make' }; }],
  ['make', () => { t.cloudflare.fail = { op: 'setKeys' }; }],
  ['make', () => { t.helenite.fail.exportTo = 'The disk is full.'; }],
  ['tables', () => { t.cloudflare.fail = { op: 'migrate', after: 1, ...wait }; }],
  ['copy', () => { t.cloudflare.fail = { op: 'load', after: 1 }; }],
  ['copy', () => { t.cloudflare.fail = { op: 'load', how: 'drop' }; }],
  ['copy', () => { t.helenite.fail.hold = 'busy'; }],
  ['compare', () => { t.cloudflare.fail = { op: 'dump', after: 1 }; }],
  ['compare', () => { t.cloudflare.bend = (rows) => { if (rows[3]?.title) rows[3].title += ' '; }; }],
  ['switch', () => { t.helenite.fail.switch = 'The disk is full.'; }],
])('stopped at %s, the app keeps the database it had, and a second try works', async (step, breaks) => {
  const before = await t.helenite.rows();
  breaks();
  const m = await t.move('cloudflare');
  expect(m.state).toBe('failed');
  expect(titles(m)).toContain(`${step} failed`);
  expect(at()).toBe('here');
  expect(t.helenite.held).toBeNull();
  expect(await t.helenite.rows()).toEqual(before);
  t.cloudflare.fail = t.cloudflare.bend = null;
  t.helenite.fail = {};
  expect((await t.move('cloudflare')).error).toBe('');
  expect(await t.helenite.rows()).toEqual(before);
});

test.each(['exportTo', 'stage', 'stagedExport', 'switch'])('back to this Mac, stopped at %s, it stays at the host and open', async (op) => {
  await t.move('cloudflare');
  const before = await t.helenite.rows();
  t.helenite.fail[op] = 'The disk is full.';
  // A slow cleanup: the move must not be over before it is.
  t.helenite.hook = async (called) => { if (called === 'unstage') await new Promise((r) => setTimeout(r, 50)); };
  const m = await t.move('here');
  expect([m.state, at(), t.helenite.staged]).toEqual(['failed', 'cloudflare', null]);
  expect((await t.cloudflare.store.meta()).hold).toBeFalsy();
  expect(await t.helenite.rows()).toEqual(before);
  t.helenite.fail = {};
  expect((await t.move('here')).error).toBe('');
  expect(await t.helenite.rows()).toEqual(before);
});

test.each(['load', 'dump'])('from one host to the other, stopped at %s, it stays at the first', async (op) => {
  await t.move('cloudflare');
  t.supabase.fail = { op };
  expect((await t.move('supabase')).state).toBe('failed');
  expect(at()).toBe('cloudflare');
  expect((await t.cloudflare.store.meta()).phase).toBe('open');
});

test('an answer that got lost is asked for again', async () => {
  t.cloudflare.fail = { op: 'load', how: 'drop', times: 2 };
  expect((await t.move('cloudflare')).error).toBe('');
});

test('a switch whose answer got lost is not told as a failure', async () => {
  const { call } = t.helenite;
  t.helenite.call = (async (op: any, arg: any) => { const v = await call(op, arg); if (op === 'switch') throw new Error('lost'); return v; }) as any;
  expect((await t.move('cloudflare')).state).toBe('done');
  expect(at()).toBe('cloudflare');
});

test.each(['no-key', 'wrong-key', 'origin', 'shut-out'] as const)('a host that lets in the wrong one (%s) gets no rows', async (broken) => {
  t.cloudflare.broken = broken;
  const m = await t.move('cloudflare');
  expect(titles(m)).toContain('stranger failed');
  expect(m.error).toMatch(/No rows were sent/);
  expect(t.cloudflare.ops).not.toContain('load');
  expect(at()).toBe('here');
});

test('Stop ends it before the next page, and the app is as it was', async () => {
  t.helenite.hook = (op) => { if (op === 'hold') t.databases.moves.get(APP)!.move.stop(); };
  const m = await t.move('cloudflare');
  expect(m.error).toBe('You stopped it.');
  expect([at(), t.helenite.held]).toEqual(['here', null]);
  await t.databases.removeUnfinished(APP);
  expect([t.cloudflare.removed, t.state.databases.length]).toEqual([1, 0]);
});

test('what Postgres cannot keep is named before anything is made', async () => {
  t.helenite.live.exec("update books set title = 'a' || char(0) || 'b' where id = 'b3'");
  const m = await t.move('supabase');
  expect(m.error).toMatch(/^books, row b3: title has a character/);
  expect(t.supabase.ops).toEqual([]);
  expect(t.state.databases[0]!.made).toEqual({});
  expect((await t.move('cloudflare')).error).toBe('');
});

test('someone is let in with a code, and shut out again', async () => {
  await t.move('cloudflare');
  const code = await t.databases.letIn(APP, 'Ana').catch((e) => e.message);
  expect(code).toMatch(/^helenite-db:/);
  const c = JSON.parse(Buffer.from(code.slice(12), 'base64url').toString());
  expect([c.a, c.h, c.n]).toEqual([APP, 'cloudflare', t.name]);
  const ask = () => callOnce(c.u, 'state', {}, { key: c.k }).then((s) => s.you, (e) => e.code);
  expect(await ask()).toEqual({ name: 'Ana', owner: false });
  expect(t.saved.join()).not.toContain(c.k);
  expect(t.databases.nameWrong(APP, 'ana')).toMatch(/already/);
  expect((await t.databases.plan({ app: APP, to: 'here', place: '' })).others).toEqual(['Ana']);
  await t.databases.shutOut(APP, 'Ana');
  expect(await ask()).toBe('no-key');
  t.cloudflare.fail = { op: 'setKeys' };
  await expect(t.databases.letIn(APP, 'Ben')).rejects.toThrow('did not take');
  expect(t.databases.record(APP)!.keys.map((k) => k.name)).toEqual(['Mac mini']);
});

test('the database an app uses is not deleted', async () => {
  await t.move('cloudflare');
  const h = t.databases.record(APP)!;
  h.state = 'old';
  await expect(t.databases.delete(h)).rejects.toThrow('uses this database');
});

test('an app with its own Worker is not moved', async () => {
  fs.mkdirSync(`${t.root}/Apps/reading-list/worker`);
  fs.writeFileSync(`${t.root}/Apps/reading-list/worker/wrangler.jsonc`, '{}');
  fs.writeFileSync(`${t.root}/Apps/reading-list/wrangler.jsonc`, '{}');
  expect(t.databases.apps()[0]!.own).toBe(true);
  await expect(t.databases.plan({ app: APP, to: 'cloudflare', place: 'acc' })).rejects.toThrow('its own Worker');
});

test('a code is read only when it is whole, and only over https', () => {
  const made = (o: object) => `helenite-db:${Buffer.from(JSON.stringify(o)).toString('base64url')}`;
  const good = { a: APP, u: 'https://x.example', h: 'cloudflare', n: 'n', k: 'k' };
  expect(readCode(` ${made(good).slice(0, 30)}\n${made(good).slice(30)} `).app).toBe(APP);
  for (const bad of ['', 'hello', made(good).slice(0, -9), made({ ...good, u: 'http://x.example' }), made({ ...good, h: 'x' })]) expect(() => readCode(bad)).toThrow('not a code');
});
