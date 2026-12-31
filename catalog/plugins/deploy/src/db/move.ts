// The steps of a move. Where `api.db` points changes in the last one, which is one write by Helenite; until then the app
// has the database it had, whatever stops this: an error, Stop, or Helenite itself ending.
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { workFolder } from '../run';
import { callOnce, gateway, GatewayRefusal, NoGateway, type Gateway } from './client';
import type { DbHost, Hosted } from './host';
import type { AppDatabase, Target } from './helenite';
import { holder, newKey } from './keys';
import { checkRows, compare, dumpOf, pages, readHeader, type Ref } from './rows';
import type { Migration } from './migrations';

export type StepId = 'make' | 'tables' | 'stranger' | 'copy' | 'compare' | 'switch';
export interface StepState { id: StepId; title: string; state: 'waiting' | 'working' | 'done' | 'failed'; note: string }

export interface MoveOptions {
  app: { id: string; name: string };
  db: AppDatabase;
  migrations: Migration[];
  /** Null: to this Mac. */
  to: { host: DbHost; record: Hosted } | null;
  /** This Mac's name on the list of who can use it. */
  mac: string;
  saved(): Promise<void>;
  changed(): void;
  sleep(ms: number): Promise<void>;
  now?(): number;
}

export class Stopped extends Error {
  constructor() {
    super('You stopped it.');
  }
}

const HOLD_SECONDS = 600;
const HOLD_AGAIN_MS = 60_000;
const n = (x: number) => x.toLocaleString('en');

export const stepsTo = (to: MoveOptions['to'], app: string): StepState[] => {
  const all: [StepId, string][] = [
    ...(to ? ([['make', 'Make the database'], ['tables', 'Set up its tables'], ['stranger', 'Check that a stranger is refused']] as [StepId, string][]) : []),
    ['copy', 'Copy the rows'], ['compare', 'Compare every row'], ['switch', `Switch ${app} to it`],
  ];
  return all.map(([id, title]) => ({ id, title, state: 'waiting', note: '' }));
};

export class Move {
  readonly steps: StepState[];
  state: 'working' | 'done' | 'failed' = 'working';
  error = '';
  /** Rows that were sent when it stopped. */
  sent = 0;
  private stopping = false;
  private readonly hold = randomUUID();
  private held = 0;
  private readonly now: () => number;

  constructor(private o: MoveOptions) {
    this.steps = stepsTo(o.to, o.app.name);
    this.now = o.now ?? Date.now;
  }

  /** It ends before the next page of rows or the next step. The switch itself cannot be stopped. */
  stop(): void {
    this.stopping = true;
    this.o.changed();
  }
  get stops(): boolean {
    return this.stopping && this.state === 'working';
  }

  private note(id: StepId, note: string): void {
    this.steps.find((s) => s.id === id)!.note = note;
    this.o.changed();
  }
  private async step<T>(id: StepId, run: () => Promise<T>): Promise<T> {
    this.go();
    const s = this.steps.find((x) => x.id === id)!;
    s.state = 'working';
    this.o.changed();
    try {
      const v = await run();
      s.state = 'done';
      return v;
    } catch (e) {
      s.state = 'failed';
      throw e;
    }
  }
  private go(): void {
    if (this.stopping) throw new Stopped();
  }

  /** Writes to the database it leaves are refused from now on, until it is let go or this stops saying so. */
  private async keepHeld(): Promise<void> {
    const at = this.now();
    if (this.held && at - this.held < HOLD_AGAIN_MS) return;
    if (this.held && at - this.held >= HOLD_SECONDS * 1000) throw new Error('The move was interrupted for too long, and the app may have changed since. Try again.');
    await this.o.db('hold', { id: this.hold, seconds: HOLD_SECONDS });
    this.held = at;
  }

  async run(): Promise<void> {
    const { o } = this;
    const dir = workFolder();
    const file = path.join(dir, 'rows.jsonl');
    try {
      const target = o.to ? await this.toHost(o.to, dir, file) : await this.toHere(dir, file);
      await this.step('switch', async () => {
        await this.keepHeld();
        try {
          await o.db('switch', { hold: this.hold, to: target });
        } catch (e) {
          // An answer that got lost: where it points says what happened.
          const now = await o.db('where').catch(() => null);
          if (!now || now.at !== target.at || (now.at === 'hosted' && target.at === 'hosted' && now.address !== target.address)) throw e;
        }
      });
      this.state = 'done';
    } catch (e) {
      this.error = (e as Error)?.message ?? String(e);
      await o.db('hold', { id: this.hold, seconds: 0 }).catch(() => {});
      if (!o.to) await o.db('unstage').catch(() => {});
      // Said only now: a second try must not start while this one is still cleaning up.
      this.state = 'failed';
    } finally {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
      o.changed();
    }
  }

  private async toHost({ host, record }: NonNullable<MoveOptions['to']>, dir: string, file: string): Promise<Target> {
    const { o } = this;
    const [key, second] = [newKey(), newKey()];
    let call!: Gateway;
    const last = o.migrations.at(-1)?.number ?? 0;
    await this.step('make', async () => {
      this.note('make', record.name);
      // What the host could not keep is found before anything is made there.
      const trial = path.join(dir, 'trial.jsonl');
      await o.db('exportTo', { path: trial });
      await checkRows(trial, typesOf(o.migrations), host.limits);
      fs.rmSync(trial);
      this.go();
      await host.look(record);
      await host.make(record, o.saved, (text) => this.note('make', text));
      this.note('make', record.name);
      record.keys = [holder(o.mac, key, true), holder('Check', second)];
      await o.saved();
      await host.setKeys(record);
      call = gateway(record.address, key, o.sleep);
    });
    let refs = new Map<string, Ref[]>();
    await this.step('tables', async () => {
      // A new address, and a new list, take a while to be known everywhere.
      await this.until(async () => (await callOnce(record.address, 'state', {}, { key })).you.owner === true, 'The gateway does not answer yet');
      await call('phase', { to: 'loading' });
      for (const m of o.migrations) {
        this.go();
        await call('migrate', m);
      }
      const state = await call('state', { schema: true });
      refs = new Map(state.tables.map((t: { name: string; refs: Ref[] }) => [t.name, t.refs]));
      this.note('tables', o.migrations.length === 1 ? '1 update' : `${o.migrations.length} updates`);
      await host.checkClosed?.(record, [...refs.keys()]);
    });
    await this.step('stranger', async () => {
      await this.checkKeys(host, record, key, second);
      this.note('stranger', 'No key and a wrong key were refused, a second device was let in');
    });
    const total = await this.step('copy', async () => {
      const rows = await this.export(file, last);
      this.note('copy', `0 of ${n(rows)}`);
      for await (const page of pages(file, refs)) {
        this.go();
        await this.keepHeld();
        try {
          await call('load', page);
        } catch (e) {
          throw e instanceof GatewayRefusal ? new Error(`${host.name} did not take the rows of ${page.table}: ${e.message}`) : new Error(`${host.name} stopped answering after ${n(this.sent)} rows.`);
        }
        this.sent += page.rows.length;
        this.note('copy', `${n(this.sent)} of ${n(rows)}`);
      }
      return rows;
    });
    await this.step('compare', async () => {
      await this.same(file, (table, after) => call('dump', { table, after }), total);
      await call('phase', { to: 'open' });
    });
    return { at: 'hosted', host: host.id, address: record.address, name: record.name, key, owner: true };
  }

  private async toHere(dir: string, file: string): Promise<Target> {
    const { o } = this;
    const total = await this.step('copy', async () => {
      const rows = await this.export(file, o.migrations.at(-1)?.number ?? 0);
      this.go();
      await o.db('stage', { from: file });
      this.note('copy', `${n(rows)} of ${n(rows)}`);
      return rows;
    });
    await this.step('compare', async () => {
      const staged = path.join(dir, 'staged.jsonl');
      await o.db('stagedExport', { path: staged });
      await this.same(file, dumpOf(staged), total);
    });
    return { at: 'here' };
  }

  private async export(file: string, last: number): Promise<number> {
    await this.keepHeld();
    const { rows } = await this.o.db('exportTo', { path: file });
    const { migration } = await readHeader(file);
    if (migration !== last) throw new Error(`${this.o.app.name} was updated just now. Open it once, then try again.`);
    return rows;
  }

  private async same(file: string, dump: Parameters<typeof compare>[1], total: number): Promise<void> {
    const done = await compare(file, async (table, after) => {
      this.go();
      await this.keepHeld();
      return dump(table, after);
    }, (d) => this.note('compare', `${n(d)} of ${n(total)}`)).catch((e) => {
      throw e instanceof Stopped || e instanceof GatewayRefusal || e instanceof NoGateway ? e : new Error(`The copy is not the same: ${(e as Error).message}`);
    });
    this.note('compare', `${n(done)} of ${n(total)}, all the same`);
  }

  /** Asks again until it is so, for five minutes at most. */
  private async until(so: () => Promise<boolean>, not: string): Promise<void> {
    let last = '';
    for (let turn = 0; turn < 60; turn++) {
      this.go();
      if (turn) await this.o.sleep(5_000);
      try {
        if (await so()) return;
      } catch (e) {
        if (e instanceof Wrong) throw e;
        last = ` (${(e as Error).message})`;
      }
    }
    throw new Error(`${not}${last}. Try again in a few minutes.`);
  }

  /** No key, a wrong one and a web page are refused, a second device is let in, and refused once it is off the list. */
  private async checkKeys(host: DbHost, record: Hosted, key: string, second: string): Promise<void> {
    const refused = async (who: string, code: string, k: string | null, headers?: Record<string, string>) => {
      try {
        await callOnce(record.address, 'state', {}, { key: k, headers });
      } catch (e) {
        if (e instanceof GatewayRefusal && e.code === code) return true;
        throw e;
      }
      throw new Wrong(`${record.address} lets in ${who}. No rows were sent.`);
    };
    await this.until(() => refused('someone without a key', 'no-key', null), 'Could not check that a stranger is refused');
    await this.until(() => refused('someone with a wrong key', 'no-key', newKey()), 'Could not check that a wrong key is refused');
    await this.until(() => refused('a web page', 'browser', key, { origin: 'https://example.com' }), 'Could not check that a web page is refused');
    await this.until(async () => {
      const { you } = await callOnce(record.address, 'state', {}, { key: second });
      if (you.owner) throw new Wrong('A second device got the rights of the first. No rows were sent.');
      return true;
    }, 'A second device was not let in');
    record.keys = record.keys.filter((k) => k.owner);
    await this.o.saved();
    await host.setKeys(record);
    // Several places answer for one address: it has to be refused more than once.
    let times = 0;
    await this.until(async () => {
      try {
        await callOnce(record.address, 'state', {}, { key: second });
        times = 0;
      } catch (e) {
        if (!(e instanceof GatewayRefusal && e.code === 'no-key')) throw e;
        if (++times >= 3) return true;
      }
      return false;
    }, 'A device that was shut out is still let in. No rows were sent');
    await this.until(async () => (await callOnce(record.address, 'state', {}, { key })).you.owner === true, 'This Mac is not let in any more');
  }
}
/** An answer that no waiting makes right. */
class Wrong extends Error {}

/** The types of the columns, as the migrations write them: for what Postgres would refuse. */
export function typesOf(migrations: Migration[]): Map<string, Map<string, string>> {
  const out = new Map<string, Map<string, string>>();
  const TYPE = /^\s*([a-z][a-z0-9_]*)\s+(text|bigint|double\s+precision)\b/i;
  const add = (table: string, column: string) => {
    const m = TYPE.exec(column);
    if (m) out.set(table, (out.get(table) ?? new Map()).set(m[1]!.toLowerCase(), m[2]!.toLowerCase().replace(/\s+/g, ' ')));
  };
  for (const sql of migrations.flatMap((m) => m.statements)) {
    const text = sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, ' ');
    const make = /^\s*create\s+table\s+(?:if\s+not\s+exists\s+)?(\w+)\s*\(([\s\S]*)\)\s*$/i.exec(text);
    if (make) {
      let depth = 0;
      let part = '';
      for (const c of `${make[2]!},`) {
        if (c === '(') depth++;
        else if (c === ')') depth--;
        if (c === ',' && !depth) (add(make[1]!.toLowerCase(), part), (part = ''));
        else part += c;
      }
    }
    const alter = /^\s*alter\s+table\s+(\w+)\s+add\s+(?:column\s+)?([\s\S]*)$/i.exec(text);
    if (alter) add(alter[1]!.toLowerCase(), alter[2]!);
    const rename = /^\s*alter\s+table\s+(\w+)\s+rename\s+to\s+(\w+)\s*$/i.exec(text);
    if (rename && out.has(rename[1]!)) (out.set(rename[2]!, out.get(rename[1]!)!), out.delete(rename[1]!));
    const column = /^\s*alter\s+table\s+(\w+)\s+rename\s+(?:column\s+)?(\w+)\s+to\s+(\w+)\s*$/i.exec(text);
    const type = column && out.get(column[1]!)?.get(column[2]!);
    if (type) (out.get(column[1]!)!.set(column[3]!, type), out.get(column[1]!)!.delete(column[2]!));
  }
  return out;
}
