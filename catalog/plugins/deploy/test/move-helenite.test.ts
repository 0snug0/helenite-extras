// The move with Helenite's own half of it, not the stand-in: its databases, its processes, its files and its kept keys,
// behind the calls a window makes. `HELENITE_APP=<a checkout of the app>` turns it on.
import { buildSync } from 'esbuild';
import { fork } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AppDatabase, HostId } from '../src/db/helenite';
import type { Hosted } from '../src/db/host';
import type { State } from '../src/state';
import { APP, SAMPLE } from './db-stage';
import { Databases, FakeHost } from './move-stage';

const HELENITE = process.env.HELENITE_APP;
const TABLES = { books: 'select * from books order by id', ratings: 'select * from ratings order by id' };

describe.skipIf(!HELENITE)('a move in Helenite itself', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-helenite-'));
  const main = path.join(HELENITE ?? '', 'packages/apps-runtime/src/main');
  let real: any;
  const build = (code: string, outfile: string) => buildSync({ stdin: { contents: code, resolveDir: main, loader: 'ts' }, outfile, bundle: true, platform: 'node', format: 'cjs', target: 'node24', external: ['electron'], logLevel: 'error' });
  const runner = path.join(tmp, 'process.cjs');
  if (HELENITE) {
    build("import './db/process'", runner);
    build("export { createDbHost } from './db/host'; export { createDbCalls } from './db/window'; export { discoverApps } from './loader'; export { createSecretStore } from './secrets';", path.join(tmp, 'main.cjs'));
    fs.mkdirSync(path.join(tmp, 'node_modules/electron'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'node_modules/electron/index.js'), 'module.exports = {}');
    real = createRequire(import.meta.url)(path.join(tmp, 'main.cjs'));
  }
  const forks = () => {
    const child = fork(runner, [], { serialization: 'advanced', execArgv: ['--no-warnings'] });
    return { post: (m: any) => void child.send(m), onMessage: (cb: any) => void child.on('message', cb), onExit: (cb: any) => void child.on('exit', cb), kill: () => void child.kill('SIGKILL') };
  };
  const plain = (s: string) => Buffer.from([...s].reverse().join(''));
  const safeStorage = {
    isEncryptionAvailable: () => true, encryptString: plain, decryptString: (b: Buffer) => [...b.toString()].reverse().join(''),
    isAsyncEncryptionAvailable: async () => true, encryptStringAsync: async (s: string) => plain(s), decryptStringAsync: async (b: Buffer) => ({ result: [...b.toString()].reverse().join(''), shouldReEncrypt: false }),
  };

  const ends: (() => void)[] = [];
  let hosts: FakeHost[];
  beforeEach(async () => { hosts = [await new FakeHost('cloudflare').start(), await new FakeHost('supabase').start()]; });
  afterEach(() => {
    for (const e of ends.splice(0)) e();
    for (const h of hosts) h.stop();
  });

  function mac() {
    const root = fs.mkdtempSync(path.join(tmp, 'project-'));
    const userDataDir = fs.mkdtempSync(path.join(tmp, 'user-'));
    fs.cpSync(SAMPLE, path.join(root, 'Apps/reading-list'), { recursive: true });
    const net = { off: false };
    const open = () => {
      const db = real.createDbHost({
        vaultRoot: root, vaultKey: 'v1', secrets: real.createSecretStore({ userDataDir, safeStorage }), fork: forks, onChange: () => {}, pollMs: 50, againMs: 0,
        app: (id: string) => real.discoverApps(root).apps.get(id),
        fetch: (...a: Parameters<typeof fetch>) => (net.off ? Promise.reject(new TypeError('fetch failed')) : fetch(...a)),
      });
      ends.push(() => db.close());
      return db;
    };
    const m = {
      root, net, db: open(),
      /** Helenite ends and starts again. */
      again: () => (m.db.close(), (m.db = open())),
      hook: null as ((op: string) => void) | null,
      call: (async (op: string, arg?: unknown) => {
        m.hook?.(op);
        return structuredClone(await real.createDbCalls({})({ db: m.db, summary: () => null }, { id: 1 }, APP, op, structuredClone(arg)));
      }) as AppDatabase,
      rows: async () => Object.fromEntries(await Promise.all(Object.entries(TABLES).map(async ([t, q]) => [t, await m.db.query(APP, q, [])]))),
      add: (id: string) => m.db.run(APP, 'insert into books (id, title, author, status, added_at, updated_at) values (?, ?, ?, ?, ?, ?)', [id, id, '', 'later', 'x', 'x']),
      text: () => fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => fs.readFileSync(path.join(f.parentPath, f.name), 'latin1')).join('\n'),
      state: { databases: [] as Hosted[], online: [], save: async () => {} } as unknown as State,
      databases: null as unknown as InstanceType<typeof Databases>,
      move: async (to: HostId | 'here') => {
        const move = await m.databases.start({ app: APP, to, place: 'acc' });
        await vi.waitUntil(() => move.state !== 'working', { timeout: 60_000, interval: 5 });
        await new Promise((r) => setTimeout(r, 5));
        return move;
      },
    };
    m.databases = new Databases({ root, hosts, state: m.state, database: () => m.call, changed: () => {}, sleep: async () => {}, mac: 'Mac mini' });
    return m;
  }
  async function filled(n: number) {
    const m = mac();
    const odd = ['', 'It’s "quoted"', 'two\nlines\u2028more', '日本語 🐈', "'; drop table books; --"];
    const all: unknown[] = [];
    for (let i = 0; i < n; i++) all.push(['insert into books (id, title, author, status, added_at, updated_at, pages) values (?, ?, ?, ?, ?, ?, ?)', [`b${i}`, `${odd[i % 5]} ${i}`, odd[(i * 3) % 5], 'later', 'x', 'x', i % 5 ? i * 1_000_003 : null]]);
    for (let i = 0; i < n; i++) all.push(['insert into ratings (id, book_id, stars, weight, updated_at) values (?, ?, ?, ?, ?)', [`r${i}`, `b${i}`, (i % 5) + 1, ((i + 1) / 7) * 10 ** ((i % 30) - 15), 'x']]);
    for (let i = 0; i < all.length; i += 500) await m.db.batch(APP, all.slice(i, i + 500));
    return m;
  }

  test('here, to Cloudflare, to Supabase and back, with a restart after each: the same rows, and changes are kept', async () => {
    const m = await filled(1_000);
    for (const to of ['cloudflare', 'supabase', 'here'] as const) {
      const before = await m.rows();
      const move = await m.move(to);
      expect(move.error).toBe('');
      m.again();
      const where = await m.call('where');
      expect(where.at === 'here' ? 'here' : [where.host, where.state, where.owner]).toEqual(to === 'here' ? 'here' : [to, 'ready', true]);
      expect(await m.rows()).toEqual(before);
      await m.add(`after-${to}`);
      expect((await m.databases.look(m.databases.app(APP))).info?.tables.find((t) => t.name === 'books')?.rows).toBe(before.books.length + 1);
    }
    expect(m.state.databases.map((d) => [d.host, d.state])).toEqual([['cloudflare', 'old'], ['supabase', 'old']]);
    for (const h of hosts) expect((await h.store.meta()).phase).toBe('closed');
  }, 90_000);

  test('a failure at each step, both ways: the database it had, which takes changes again', async () => {
    const m = await filled(20);
    const [cloudflare] = hosts as [FakeHost, FakeHost];
    let tried = 0;
    const tries = async (to: HostId | 'here', ops: string[], failed: string) => {
      const at = (await m.call('where')).at;
      const before = await m.rows();
      m.hook = (op) => { if (ops.includes(op)) throw new Error('The disk is full.'); };
      const move = await m.move(to);
      m.hook = null;
      expect(move.steps.find((s) => s.state === 'failed')?.id).toBe(failed);
      expect((await m.call('where')).at).toBe(at);
      expect(await m.rows()).toEqual(before);
      await m.add(`still-${tried++}`);
    };
    await tries('cloudflare', ['exportTo'], 'make');
    for (const [op, step] of [['migrate', 'tables'], ['load', 'copy'], ['dump', 'compare']] as const) {
      cloudflare.fail = { op, times: 100 };
      await tries('cloudflare', [], step);
    }
    cloudflare.fail = null;
    await tries('cloudflare', ['switch'], 'switch');
    expect((await m.move('cloudflare')).error).toBe('');
    await tries('here', ['stage'], 'copy');
    await tries('here', ['stagedExport'], 'compare');
    await tries('here', ['switch'], 'switch');
    expect((await m.move('here')).error).toBe('');
  }, 90_000);

  test('a second Mac is let in with a code, reads without the network, and is shut out; no key is in either project', async () => {
    const m = await filled(20);
    expect((await m.move('cloudflare')).error).toBe('');
    const code = await m.databases.letIn(APP, 'Ana');
    const ana = mac();
    // Straight to Helenite: Deploy takes only https, and this host is on this computer.
    await ana.call('join', { code });
    expect(await ana.rows()).toEqual(await m.rows());
    await ana.add('from-ana');
    expect((await m.rows()).books.map((b: any) => b.id)).toContain('from-ana');
    await vi.waitFor(async () => expect((await ana.call('where') as any).copied).toBeTruthy(), 5_000);
    ana.net.off = true;
    expect((await ana.rows()).books.length).toBeGreaterThanOrEqual(20);
    await expect(ana.add('offline')).rejects.toThrow(/no connection to Cloudflare/);
    ana.net.off = false;
    await ana.add('back');
    await expect(ana.databases.plan({ app: APP, to: 'here', place: '' })).rejects.toThrow('Only the Mac that moved');
    await m.databases.shutOut(APP, 'Ana');
    await expect(ana.add('late')).rejects.toThrow(/needs a code/);
    expect((await ana.call('where') as any).state).toBe('needs-code');
    const key = JSON.parse(Buffer.from(code.split(':')[1]!, 'base64url').toString()).k;
    for (const x of [m, ana]) expect(x.text()).not.toContain(key);
  }, 60_000);
});
