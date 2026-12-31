// A move without any account: Helenite's calls on Node's SQLite, and hosts that are the real gateway behind a real port.
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { vi } from 'vitest';
import { callOnce } from '../src/db/client';
import { nameOf, type DbHost, type Hosted } from '../src/db/host';
import type { AppDatabase, HostId, Target } from '../src/db/helenite';
import { keyList } from '../src/db/keys';
import type { State } from '../src/state';
import { d1Store } from '@helenite/db-gateway';
import { serve, type Store } from '@helenite/db-gateway';
import { pgStore } from '../src/web/db-pg-store';
import { APP, d1, migrations, pglite, SAMPLE } from './db-stage';
import { openDb } from './sqlite';

vi.mock('page:db-worker.js', () => ({ default: '/* worker */' }));
vi.mock('page:cloudflare-worker.js', () => ({ default: '/* page worker */' }));
vi.mock('page:db-function.js', () => ({ default: '/* function */' }));
export const { Databases } = await import('../src/db/databases');

const TABLES = ['books', 'ratings'];

/** Helenite's half, as docs/dev/app-database-hosts.md has it, for one app. */
export class FakeHelenite {
  live = this.fresh();
  staged: DatabaseSync | null = null;
  target: Target = { at: 'here' };
  backup: { name: string; size: number; at: string } | null = null;
  held: string | null = null;
  /** Throws from the call named. */
  fail: Partial<Record<string, string>> = {};
  calls: string[] = [];
  hook: ((op: string) => void | Promise<void>) | null = null;

  private fresh(): DatabaseSync {
    const db = openDb();
    db.exec('pragma foreign_keys = on');
    for (const m of migrations()) for (const s of m.statements) db.exec(s);
    return db;
  }
  fill(books: number, ratings = books): this {
    const b = this.live.prepare('insert into books values (?, ?, ?, ?, ?, ?, ?)');
    const r = this.live.prepare('insert into ratings values (?, ?, ?, ?, ?)');
    this.live.exec('begin');
    const odd = ['', 'It’s "quoted"', 'two\nlines\u2028and\u0085more', '日本語 🐈', '\\n {"a":1}', "'; drop table books; --", '  spaces  '];
    for (let i = 0; i < books; i++) b.run(`b${i}`, `${odd[i % odd.length]} ${i}`, odd[(i * 3) % odd.length]!, ['later', 'reading', 'done'][i % 3]!, '2026-12-30T09:00:00.000Z', 'x', i % 5 ? i * 1_000_003 : null);
    for (let i = 0; i < ratings; i++) r.run(`r${i}`, `b${i}`, (i % 5) + 1, (i + 1) / 7 * 10 ** (i % 30 - 15), 'x');
    this.live.exec('commit');
    return this;
  }
  /** What the app would read, all of it, wherever it is. */
  async rows(): Promise<any> {
    return this.target.at === 'here' ? read(this.live) : Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, await this.dump(t)])));
  }
  private async dump(table: string): Promise<any[]> {
    const out: any[] = [];
    for (let after: string | null = null, more = true; more; ) {
      const page: any = await callOnce((this.target as any).address, 'dump', { table, after }, { key: (this.target as any).key });
      out.push(...page.rows);
      more = page.more;
      after = out.at(-1)?.id ?? null;
    }
    return out;
  }
  private write(file: string, all: Record<string, any[]>) {
    const lines = [JSON.stringify({ format: 'helenite-app-database', version: 1, app: APP, migration: 2, exported: 'now', tables: TABLES.map((name) => ({ name, columns: [], rows: all[name]!.length })) })];
    for (const t of TABLES) for (const row of all[t]!) lines.push(JSON.stringify({ table: t, row }));
    fs.writeFileSync(file, `${lines.join('\n')}\n`);
    return { rows: lines.length - 1 };
  }

  call: AppDatabase = async (op, arg?: any): Promise<any> => {
    this.calls.push(op);
    await this.hook?.(op);
    if (this.fail[op]) throw new Error(this.fail[op]);
    const t = this.target;
    if (op === 'where') return t.at === 'here' ? { at: 'here', backup: this.backup } : { at: 'hosted', host: t.host, address: t.address, name: t.name, state: 'ready', owner: true, copied: null, backup: this.backup };
    if (op === 'info') return { size: 1_400_000, migration: 2, tables: Object.entries(await this.rows()).map(([name, r]) => ({ name, rows: (r as any[]).length })) };
    if (op === 'hold') {
      if (t.at === 'hosted') await callOnce(t.address, 'hold', arg, { key: t.key });
      this.held = arg.seconds ? arg.id : null;
      return null;
    }
    if (op === 'exportTo') return this.write(arg.path, await this.rows());
    if (op === 'stage') {
      const db = this.fresh();
      db.exec('begin; pragma defer_foreign_keys = on');
      let n = 0;
      for (const line of fs.readFileSync(arg.from, 'utf8').split('\n').slice(1).filter(Boolean)) {
        const { table, row } = JSON.parse(line);
        db.prepare(`insert into ${table} (${Object.keys(row).join(', ')}) values (${Object.keys(row).map(() => '?').join(', ')})`).run(...(Object.values(row) as any[]));
        n++;
      }
      db.exec('commit');
      this.staged = db;
      return { rows: n };
    }
    if (op === 'stagedExport') return this.write(arg.path, read(this.staged!));
    if (op === 'unstage') return void (this.staged = null);
    if (op === 'dropBackup') return void (this.backup = null);
    if (op === 'switch') {
      if (arg.hold !== this.held) throw new Error('The hold has lapsed.');
      if (t.at === 'hosted') await callOnce(t.address, 'phase', { to: 'closed' }, { key: t.key });
      if (arg.to.at === 'here') (this.live = this.staged!), (this.staged = null);
      else if (t.at === 'here') this.backup = { name: 'moved.db', size: 1, at: 'now' };
      this.target = arg.to;
      this.held = null;
      return { closed: true };
    }
    throw new Error(`no ${op}`);
  };
}
const read = (db: DatabaseSync) => Object.fromEntries(TABLES.map((t) => [t, db.prepare(`select * from ${t} order by id`).all().map((r) => ({ ...r }))]));

/** A host whose gateway is ours and whose account is this object. */
export class FakeHost implements DbHost {
  name: string;
  place = { label: 'Account', hint: '' };
  free = '';
  limits: DbHost['limits'];
  store!: Store;
  keys: string | undefined;
  /** Refuses the call named, as many times as told. */
  fail: { op: string; after?: number; how?: 'drop' | 'status'; times?: number } | null = null;
  /** Lets someone in who should not be. */
  broken: 'no-key' | 'wrong-key' | 'origin' | 'shut-out' | null = null;
  /** Changes a page of rows on its way in. */
  bend: ((rows: any[]) => void) | null = null;
  ops: string[] = [];
  removed = 0;
  private server!: http.Server;
  private seen = new Map<string, number>();
  private all = new Set<string>();

  constructor(readonly id: HostId) {
    this.name = id === 'cloudflare' ? 'Cloudflare' : 'Supabase';
    this.limits = id === 'cloudflare' ? { rowBytes: 1_900_000, strict: false } : { rowBytes: 5_000_000, strict: true };
  }
  async start(): Promise<this> {
    this.server = http.createServer(async (req, res) => {
      const parts: Buffer[] = [];
      for await (const p of req) parts.push(p as Buffer);
      const body = JSON.parse(Buffer.concat(parts).toString());
      this.ops.push(body.op);
      const n = (this.seen.get(body.op) ?? 0) + 1;
      this.seen.set(body.op, n);
      const f = this.fail;
      if (f && f.op === body.op && n > (f.after ?? 0) && (f.times ?? Infinity) > 0) {
        f.times = (f.times ?? Infinity) - 1;
        return f.how === 'drop' ? void req.socket.destroy() : void res.writeHead(503).end('<html>');
      }
      if (body.op === 'load') this.bend?.(body.args.rows);
      const headers = new Headers(req.headers as Record<string, string>);
      const key = headers.get('x-helenite-key');
      const owner = [...this.all][0];
      if (this.broken === 'no-key' && !key && owner) headers.set('x-helenite-key', owner);
      if (this.broken === 'wrong-key' && key && !this.all.has(key) && this.all.size) headers.set('x-helenite-key', owner!);
      if (this.broken === 'origin') headers.delete('origin');
      const answer = await serve(new Request('https://gateway.example/', { method: 'POST', headers, body: JSON.stringify(body) }), { app: APP, keys: this.broken === 'shut-out' ? this.first : this.keys, store: this.store });
      if (answer.ok && key && !headers.has('origin')) this.all.add(key);
      res.writeHead(answer.status, { 'content-type': 'application/json' }).end(await answer.text());
    });
    await new Promise<void>((r) => this.server.listen(0, '127.0.0.1', r));
    return this;
  }
  private first: string | undefined;
  stop() {
    this.server.closeAllConnections();
    this.server.close();
  }
  state = async () => ({ state: 'ready' as const, account: 'sam@x.example' });
  places = async () => [{ id: 'acc', name: 'Sam’s account' }];
  costs = () => [];
  tooMuch = () => null;
  written = (t: { rows: number }[]) => t.reduce((n, x) => n + x.rows, 0);
  creates = (name: string) => [name];
  look = async () => {};
  async make(h: Hosted, saved: () => Promise<void>) {
    // Postgres takes a while to start, so only where it is used.
    this.store ??= this.id === 'cloudflare' ? d1Store(d1()) : pgStore((await pglite()).pg, APP);
    if (this.fail?.op === 'make') throw new Error('Cloudflare said no.');
    h.made.database = 'yes';
    h.address = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/`;
    await saved();
  }
  async setKeys(h: Hosted) {
    if (this.fail?.op === 'setKeys') throw new Error('Cloudflare did not take the list.');
    this.keys = keyList(h.keys);
    this.first ??= this.keys;
  }
  async remove() {
    this.removed++;
  }
  page = () => 'https://example.com';
}

export async function stage(books = 20) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-move-'));
  fs.cpSync(SAMPLE, path.join(root, 'Apps/reading-list'), { recursive: true });
  const helenite = new FakeHelenite().fill(books);
  const cloudflare = await new FakeHost('cloudflare').start();
  const supabase = await new FakeHost('supabase').start();
  const saved: string[] = [];
  const state = { databases: [] as Hosted[], online: [], save: async () => void saved.push(JSON.stringify(state.databases)) } as unknown as State;
  const databases = new Databases({ root, hosts: [cloudflare, supabase], state, database: () => helenite.call, changed: () => {}, sleep: async () => {}, mac: 'Mac mini' });
  /** Moves, and waits for its end. */
  const move = async (to: HostId | 'here') => {
    const m = await databases.start({ app: APP, to, place: 'acc' });
    await vi.waitUntil(() => m.state !== 'working', { timeout: 60_000, interval: 5 });
    await new Promise((r) => setTimeout(r, 5));
    return m;
  };
  return { root, helenite, cloudflare, supabase, state, saved, databases, move, name: nameOf(APP), end: () => (cloudflare.stop(), supabase.stop(), fs.rmSync(root, { recursive: true, force: true })) };
}
