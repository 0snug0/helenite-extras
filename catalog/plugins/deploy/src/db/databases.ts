// The apps' databases: where each is, what a move would do, the move itself, and who can use one. The view asks only this.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parse } from 'yaml';
import { splitFrontmatter } from '../frontmatter';
import { hasWorker } from '../pack';
import type { State } from '../state';
import { callOnce } from './client';
import type { DbHost, Fact, Hosted } from './host';
import { nameOf } from './host';
import type { AppDatabase, HostId, Info, Where } from './helenite';
import { codeOf, holder, nameWrong, newKey, readCode } from './keys';
import { indexesOf, readMigrations } from './migrations';
import { Move } from './move';
import { FRESH } from './supabase';

export interface DbApp {
  id: string;
  name: string;
  /** Its folder in the project. */
  folder: string;
  /** It has a Worker of its own, with a sync that works offline. */
  own: boolean;
  /** It uses `api.db`. */
  database: boolean;
}
export interface AppState { app: DbApp; where: Where; info: Info | null; /** Why it could not be read. */ error?: string }

export type To = HostId | 'here';
/** What the form asks. */
export interface MoveDraft { app: string; to: To; /** The account or the project; `FRESH` for a new one. */ place: string }

export interface MovePlan {
  app: DbApp;
  from: Where;
  info: Info;
  host: DbHost | null;
  /** What the account or project is called. */
  place: string;
  account: string;
  costs: Fact[];
  tooMuch: string | null;
  creates: string[];
  /** Those who lose access, or need a new code. */
  others: string[];
  /** An older copy at the host that this move replaces. */
  replaces: boolean;
}

export interface DatabasesHost {
  root: string;
  hosts: DbHost[];
  state: State;
  database(id: string): AppDatabase | null;
  /** `now`: a move went on, and nothing else changed. */
  changed(now?: 'moving'): void;
  sleep(ms: number): Promise<void>;
  mac?: string;
}

const APPS = 'Apps';

export class Databases {
  /** The last move of each app since Helenite started. */
  readonly moves = new Map<string, { move: Move; draft: MoveDraft; from: Where }>();

  constructor(private o: DatabasesHost) {}

  get hosts(): DbHost[] {
    return this.o.hosts;
  }
  host(id: string): DbHost {
    const h = this.o.hosts.find((x) => x.id === id);
    if (!h) throw new Error(`This version of the plugin does not know ${id}.`);
    return h;
  }
  /** What this Mac is called on the list. */
  get mac(): string {
    return (this.o.mac ?? os.hostname().replace(/\.local$/, '').replace(/-/g, ' ')).slice(0, 40) || 'This Mac';
  }

  /** The apps with a database: `api.db`, or one behind a Worker of their own. */
  apps(): DbApp[] {
    let names: string[] = [];
    try {
      names = fs.readdirSync(path.join(this.o.root, APPS));
    } catch {}
    const out: DbApp[] = [];
    for (const n of names) {
      const dir = path.join(this.o.root, APPS, n);
      try {
        const fm = parse(splitFrontmatter(fs.readFileSync(path.join(dir, 'app.md'), 'utf8')).yaml ?? '');
        if (fm?.['helenite-app'] === 1 && typeof fm.id === 'string' && (fm.database === true || hasWorker(dir))) out.push({ id: fm.id, name: String(fm.name ?? fm.id), folder: `${APPS}/${n}`, own: hasWorker(dir), database: fm.database === true });
      } catch {
        // No app, or one Helenite says is damaged.
      }
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }
  app(id: string): DbApp {
    const a = this.apps().find((x) => x.id === id);
    if (!a) throw new Error('This app is not in the project any more, or has no database.');
    return a;
  }
  private db(id: string): AppDatabase {
    const db = this.o.database(id);
    if (!db) throw new Error('This Helenite cannot move databases yet. Update Helenite.');
    return db;
  }

  /** Where one app's database is. */
  async look(app: DbApp): Promise<AppState> {
    try {
      const db = this.db(app.id);
      const where = await db('where').catch((e) => {
        throw /no operation/i.test((e as Error).message) ? new Error('This Helenite cannot move databases yet. Update Helenite.') : e;
      });
      await this.settle(app.id, where);
      const info = where.at === 'hosted' && where.state !== 'ready' ? null : await db('info');
      return { app, where, info };
    } catch (e) {
      return { app, where: { at: 'here', backup: null }, info: null, error: (e as Error).message };
    }
  }
  list(): Promise<AppState[]> {
    return Promise.all(this.apps().filter((a) => a.database).map((a) => this.look(a)));
  }

  /** Helenite says which database is used. The records follow, also when Helenite stopped right after a switch. */
  private async settle(app: string, where: Where): Promise<void> {
    if (this.moving(app)) return;
    let changed = false;
    for (const d of this.o.state.databases.filter((x) => x.app === app)) {
      const used = where.at === 'hosted' && !!d.address && d.address === where.address;
      const state = used ? 'live' : d.state === 'live' ? 'old' : d.state;
      if (state !== d.state) (d.state = state), (changed = true);
    }
    if (changed) await this.o.state.save();
  }

  /** The record of the database an app uses, or of one it moved away from. */
  record(app: string, state: Hosted['state'] = 'live', host?: string): Hosted | undefined {
    return this.o.state.databases.find((d) => d.app === app && d.state === state && (!host || d.host === host));
  }
  old(app: string): Hosted[] {
    return this.o.state.databases.filter((d) => d.app === app && d.state === 'old');
  }
  moving(app: string): boolean {
    return this.moves.get(app)?.move.state === 'working';
  }

  /** The record a move into this place fills: one that was started there, or the copy that was left there. */
  private target(app: DbApp, host: DbHost, place: { id: string; name: string }, account: string): Hosted {
    const there = this.o.state.databases.find((d) => d.app === app.id && d.host === host.id && d.state !== 'live');
    // A project that was made by a try that stopped is a place of its own by now.
    if (there && (there.project === place.id || (place.id === FRESH && there.made.project))) return there;
    if (there) throw new Error(`${there.state === 'old' ? 'An older database' : 'What an unfinished move made'} of ${app.name} is still in ${host.name}, in ${there.place}. Remove it first, under More.`);
    return { app: app.id, appName: app.name, host: host.id, account, project: place.id, place: place.name, name: nameOf(app.id), address: '', keys: [], state: 'making', made: {} };
  }

  /** What a move would do. Changes nothing, here or at the host. */
  async plan(d: MoveDraft): Promise<MovePlan> {
    const app = this.app(d.app);
    if (app.own) throw new Error(`${app.name} has its own Worker, with a sync that also works offline. Moving its database here would take that away.`);
    if (this.moving(app.id)) throw new Error(`${app.name} is being moved already.`);
    const db = this.db(app.id);
    const from = await db('where');
    if (from.at === 'hosted') {
      if (from.state === 'paused') throw new Error('Supabase paused this database. Press Resume project in Supabase, then move it.');
      if (from.state !== 'ready') throw new Error(`${app.name}’s database cannot be reached now. Try again when it can.`);
      if (!from.owner) throw new Error('Only the Mac that moved this database can move it again.');
    }
    if (from.at === (d.to === 'here' ? 'here' : 'hosted') && (from.at === 'here' || from.host === d.to)) throw new Error(`${app.name}’s database is there already.`);
    const info = await db('info');
    const others = from.at === 'hosted' ? (this.record(app.id)?.keys ?? []).filter((k) => !k.owner).map((k) => k.name) : [];
    const base = { app, from, info, others };
    if (d.to === 'here') return { ...base, host: null, place: '', account: '', costs: [], tooMuch: null, creates: [], replaces: false };
    const host = this.host(d.to);
    const state = await host.state();
    if (state.state !== 'ready') throw new Error('message' in state && state.message ? state.message : `${host.name} is not ready on this computer.`);
    const place = d.place === FRESH && host.place.fresh ? { id: FRESH, name: host.place.fresh } : (await host.places()).find((p) => p.id === d.place);
    if (!place) throw new Error(`Pick ${host.id === 'cloudflare' ? 'an account' : 'a project'} first.`);
    const record = this.target(app, host, place, state.account);
    await host.look(record);
    const migrations = readMigrations(path.join(this.o.root, app.folder));
    const indexes = indexesOf(migrations);
    const written = host.written(info.tables.map((t) => ({ rows: t.rows, indexes: indexes.get(t.name) ?? 0 })));
    return {
      ...base, host, place: record.place, account: state.account, costs: host.costs(written, info.size), tooMuch: host.tooMuch(written, info.size),
      creates: host.creates(record.name, record.project === FRESH ? null : record.project), replaces: record.state === 'old',
    };
  }

  /** Starts a move the user saw the plan of. It goes on when the view is closed. */
  async start(d: MoveDraft): Promise<Move> {
    const plan = await this.plan(d);
    const { app, host } = plan;
    let to: { host: DbHost; record: Hosted } | null = null;
    if (host) {
      const record = this.target(app, host, { id: d.place, name: plan.place }, plan.account);
      record.state = 'making';
      record.account = plan.account;
      if (!this.o.state.databases.includes(record)) this.o.state.databases.push(record);
      await this.o.state.save();
      to = { host, record };
    }
    if (this.moving(app.id)) throw new Error(`${app.name} is being moved already.`);
    const move = new Move({
      app, db: this.db(app.id), migrations: readMigrations(path.join(this.o.root, app.folder)), to, mac: this.mac,
      saved: () => this.o.state.save(), changed: () => this.o.changed('moving'), sleep: this.o.sleep,
    });
    this.moves.set(app.id, { move, draft: d, from: plan.from });
    void move.run().then(async () => {
      if (move.state !== 'done') return this.o.changed();
      const before = this.record(app.id);
      if (before && before !== to?.record) before.state = 'old';
      if (to) Object.assign(to.record, { state: 'live', at: Date.now() });
      await this.o.state.save();
      this.o.changed();
    });
    this.o.changed();
    return move;
  }

  /** What a move that stopped asked for, also after a restart. */
  unfinished(app: string): MoveDraft | null {
    const last = this.moves.get(app);
    if (last?.move.state === 'failed') return last.draft;
    const h = this.record(app, 'making');
    return h && !this.moving(app) ? { app, to: h.host, place: h.project } : null;
  }
  /** Deletes what a move that did not finish made. */
  async removeUnfinished(app: string): Promise<void> {
    const h = this.record(app, 'making');
    if (h) await this.delete(h);
    if (this.moves.get(app)?.move.state !== 'working') this.moves.delete(app);
    this.o.changed();
  }
  /** Deletes a database the app moved away from, or never moved to. The one it uses is refused, whatever the record says. */
  async delete(h: Hosted): Promise<void> {
    if (this.moving(h.app)) throw new Error(`${h.appName} is being moved.`);
    const now = await this.o.database(h.app)?.('where').catch(() => null);
    if (h.state === 'live' || (h.address && now?.at === 'hosted' && now.address === h.address)) throw new Error(`${h.appName} uses this database.`);
    await this.host(h.host).remove(h, () => this.o.state.save());
    this.o.state.databases.splice(this.o.state.databases.indexOf(h), 1);
    await this.o.state.save();
    this.o.changed();
  }
  async dropBackup(app: string): Promise<void> {
    await this.db(app)('dropBackup');
    this.o.changed();
  }

  nameWrong(app: string, name: string): string | null {
    return nameWrong(name, this.record(app)?.keys ?? []);
  }
  /** Makes a key for one more person or device, and gives the code with it. It is not kept, so it can be shown only now. */
  async letIn(app: string, name: string): Promise<string> {
    const h = this.live(app);
    const wrong = this.nameWrong(app, name);
    if (wrong) throw new Error(wrong);
    const key = newKey();
    const before = h.keys;
    await this.setKeys(h, [...h.keys, holder(name.trim(), key)]);
    try {
      for (let turn = 0; ; turn++) {
        try {
          await callOnce(h.address, 'state', {}, { key });
          break;
        } catch (e) {
          if (turn >= 24) throw new Error(`${h.name} does not take the new code yet (${(e as Error).message}). Try again in a minute.`);
          await this.o.sleep(5_000);
        }
      }
    } catch (e) {
      await this.setKeys(h, before).catch(() => {});
      throw e;
    }
    return codeOf({ app, address: h.address, host: h.host, name: h.name, key });
  }
  async shutOut(app: string, name: string): Promise<void> {
    const h = this.live(app);
    await this.setKeys(h, h.keys.filter((k) => k.owner || k.name !== name));
  }
  private live(app: string): Hosted {
    const h = this.record(app);
    if (!h) throw new Error('Only the Mac that moved this database can change who uses it.');
    if (this.moving(app)) throw new Error(`${h.appName} is being moved.`);
    return h;
  }
  /** The list here says what the host was told. When the host did not take it, it stays as it was. */
  private async setKeys(h: Hosted, keys: Hosted['keys']): Promise<void> {
    const before = h.keys;
    h.keys = keys;
    try {
      await this.host(h.host).setKeys(h);
    } catch (e) {
      h.keys = before;
      throw e;
    }
    await this.o.state.save();
    this.o.changed();
  }

  /** Points an app at a database someone shared. */
  async join(app: string, code: string): Promise<string> {
    const c = readCode(code);
    const a = this.app(app);
    if (c.app !== app) throw new Error(`This code is for another app, ${c.app}. Pick that one, or ask for a code for ${a.name}.`);
    if (a.own) throw new Error(`${a.name} has its own Worker and its own sync, so it cannot use a shared database.`);
    const { name } = await this.db(app)('join', { code: code.replace(/\s+/g, '') });
    this.o.changed();
    return name;
  }
}
