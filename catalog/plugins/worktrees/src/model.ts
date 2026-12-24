// The list behind the view: finds the worktrees, checks each, measures them one at a time, and removes those that can go.
import { existsSync, statSync } from 'fs';
import { basename, join } from 'path';
import { gitDir, listWorktrees, type Worktree } from './git';
import { inUse, lookAround, type Around } from './in-use';
import { failed, wouldLose } from './loss';
import { runCommand, type Run } from './run';
import { GROUPS, sortOne, type Facts, type Reason, type Row, type Tickets } from './sort';

/** How many folders are checked at once. */
const AT_ONCE = 4;

export interface Deps {
  /** The project's folder. */
  root(): string;
  /** The folders projects are opened from. */
  roots(): Promise<string[]>;
  tickets(): Tickets | null;
  /** The open sessions, or null when they cannot be told. */
  sessions(): Promise<ReadonlySet<string> | null>;
  /** Something to draw again; with `path`, only the size of that row. */
  changed(path?: string): void;
  run?: Run;
  now?(): number;
}

export interface Progress {
  done: number;
  total: number;
}
/** A worktree that was to be removed and was not. */
export interface Kept {
  title: string;
  why: string;
}

export class Worktrees {
  state: 'loading' | 'no-git' | 'error' | 'ready' = 'loading';
  error = '';
  /** Set while the folders are being checked. */
  checking: Progress | null = null;
  /** Set while worktrees are being removed. */
  removing: Progress | null = null;
  kept: Kept[] = [];
  /** Bytes by path. */
  readonly sizes = new Map<string, number>();

  private facts = new Map<string, Facts>();
  private sessions: ReadonlySet<string> | null = null;
  /** Those measured since the last "Check again", or that could not be. */
  private measured = new Set<string>();
  /** Removed since the running check began, which may still have them on its list. */
  private removed = new Set<string>();
  private queue: Row[] = [];
  /** Ends the check and the measuring; null while no view is open. */
  private stopper: AbortController | null = null;
  private measuring = false;
  private ended = false;

  constructor(private d: Deps) {}

  private get run(): Run {
    return this.d.run ?? runCommand;
  }
  private now(): number {
    return this.d.now?.() ?? Date.now();
  }

  /** The rows in the order they are drawn: by group, the longest left first. */
  rows(): Row[] {
    const tickets = this.d.tickets();
    const order = (r: Row) => GROUPS.findIndex((g) => g.id === r.group);
    return [...this.facts.values()]
      .map((f) => sortOne(f, tickets, this.sessions, this.now()))
      .sort((a, b) => order(a) - order(b) || (a.facts.active ?? 0) - (b.facts.active ?? 0) || a.facts.name.localeCompare(b.facts.name, undefined, { numeric: true }));
  }

  /** A view opened, or "Check again". */
  async check(): Promise<void> {
    if (this.checking || this.removing || this.ended) return;
    this.stopper ??= new AbortController();
    const { signal } = this.stopper;
    this.checking = { done: 0, total: 0 };
    this.measured.clear();
    this.removed.clear();
    this.kept = [];
    if (this.state !== 'ready') this.state = 'loading';
    this.d.changed();
    try {
      await this.pass(signal);
    } catch (e) {
      this.fail('error', e instanceof Error ? e.message : String(e));
    } finally {
      // Closed and opened again meanwhile: the check that was cut off makes way for a new one.
      this.checking = null;
      if (signal.aborted && this.stopper) void this.check();
      else this.d.changed();
    }
  }

  private fail(state: 'no-git' | 'error', error = ''): void {
    this.state = state;
    this.error = error;
    this.facts.clear();
  }

  private async pass(signal: AbortSignal): Promise<void> {
    const run: Run = (cmd, args, cwd, o) => this.run(cmd, args, cwd, { ...o, signal });
    const listed = await listWorktrees(run, this.d.root());
    if (signal.aborted) return;
    if (!('list' in listed)) return 'noGit' in listed ? this.fail('no-git') : this.fail('error', listed.error);
    // One whose folder is gone takes no space; git forgets it by itself.
    const list = listed.list.slice(1).filter((w) => !w.gone || existsSync(w.path));
    const paths = new Set(list.map((w) => w.path));
    for (const path of this.facts.keys()) if (!paths.has(path)) this.facts.delete(path);
    this.state = 'ready';
    this.checking = { done: 0, total: list.length };
    this.d.changed();
    const [around, sessions] = await Promise.all([lookAround(run, () => this.d.roots()), this.d.sessions()]);
    if (signal.aborted) return;
    this.sessions = sessions;
    const waiting = [...list];
    const worker = async () => {
      for (let w = waiting.shift(); w && !signal.aborted; w = waiting.shift()) {
        const facts = await look(run, w, async () => around);
        if (signal.aborted) return;
        if (!this.removed.has(w.path)) this.facts.set(w.path, facts);
        this.checking!.done++;
        this.d.changed();
        void this.measure();
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  }

  /** A view closed and none is left. A removal goes on; the rest stops. */
  stop(): void {
    this.stopper?.abort();
    this.stopper = null;
  }

  /** The plugin is turned off: nothing more is removed after the one under way. */
  end(): void {
    this.ended = true;
    this.queue = [];
    this.stop();
  }

  /** The queue said that something changed: whether a session is open may have too. */
  async readSessions(): Promise<void> {
    if (!this.stopper) return;
    this.sessions = await this.d.sessions();
    this.d.changed();
  }

  private async measure(): Promise<void> {
    if (this.measuring) return;
    this.measuring = true;
    try {
      for (;;) {
        const signal = this.stopper?.signal;
        const next = this.rows().find((r) => !this.measured.has(r.facts.w.path))?.facts.w.path;
        if (!signal || !next) return;
        // du exits 1 when it could not read some folder, and still counts the rest.
        const r = await this.run('du', ['-sk', next], '/', { timeout: 600_000, signal });
        if (signal.aborted) continue;
        this.measured.add(next);
        const kb = /^(\d+)\t/.exec(r.stdout)?.[1];
        if (kb && this.facts.has(next)) this.sizes.set(next, Number(kb) * 1024);
        this.d.changed(next);
      }
    } finally {
      this.measuring = false;
    }
  }

  /** Whether every row has been measured, or could not be. */
  allMeasured(rows: Row[]): boolean {
    return rows.every((r) => this.sizes.has(r.facts.w.path) || this.measured.has(r.facts.w.path));
  }

  /** Removes the worktrees of `rows`, as the user saw them, one after another. Each is checked again right before. */
  async remove(rows: Row[]): Promise<void> {
    const add = rows.filter((r) => r.group === 'go' && !this.queue.includes(r));
    if (this.ended || !add.length) return;
    this.queue.push(...add);
    if (this.removing) {
      this.removing.total += add.length;
      return this.d.changed();
    }
    this.removing = { done: 0, total: add.length };
    this.kept = [];
    this.d.changed();
    for (let row = this.queue.shift(); row; row = this.queue.shift()) {
      const { path } = row.facts.w;
      const why = await this.removeOne(row).catch((e: unknown) => failed(e instanceof Error ? e.message : String(e)));
      if (why) {
        this.kept.push({ title: row.title, why: why.detail });
        // Its row says so too, until the next check.
        const facts = this.facts.get(path);
        if (facts && this.rows().find((r) => r.facts === facts)?.group === 'go') this.facts.set(path, { ...facts, loss: why });
      } else {
        this.removed.add(path);
        this.facts.delete(path);
        this.sizes.delete(path);
      }
      this.removing.done++;
      this.d.changed();
    }
    this.removing = null;
    this.d.changed();
  }

  /** Removes one, or says why it stays. */
  private async removeOne(row: Row): Promise<Reason | null> {
    const { run } = this;
    const { w } = row.facts;
    const listed = async () => {
      const l = await listWorktrees(run, this.d.root());
      return 'list' in l ? { main: l.list[0]!.path, now: l.list.slice(1).find((x) => x.path === w.path) } : null;
    };
    const same = (x: Worktree | undefined): x is Worktree => !!x && x.head === w.head && x.branch === w.branch && x.locked === w.locked;
    const moved: Reason = { text: 'Changed', detail: 'It changed since it was listed', tone: 'warning' };

    const first = await listed();
    if (!first) return failed('git could not list the worktrees');
    // Something else removed it meanwhile.
    if (!first.now && !existsSync(w.path)) return null;
    if (!first.now) return moved;
    // What it holds comes first, as reading that is slow; what may change in a moment is read last.
    const facts = await look(run, first.now, () => lookAround(run, () => this.d.roots()));
    this.sessions = await this.d.sessions();
    if (!this.removed.has(w.path)) this.facts.set(w.path, facts);
    const again = sortOne(facts, this.d.tickets(), this.sessions, this.now());
    if (again.group !== 'go') return again.reason;
    const last = await listed();
    if (!same(first.now) || !last || !same(last.now)) return moved;

    // Only the lock just judged to be left behind.
    if (last.now.locked !== undefined) await run('git', ['worktree', 'unlock', w.path], last.main);
    // No time limit: a removal cut off part-way leaves a worktree that looks changed.
    let r = await run('git', ['worktree', 'remove', w.path], last.main, { timeout: 0 });
    // Git refuses any worktree with a submodule unless forced. Theirs were checked above, and one --force still refuses
    // a worktree locked since then.
    if (r.code !== 0 && /containing submodules/.test(r.stderr)) r = await run('git', ['worktree', 'remove', '--force', w.path], last.main, { timeout: 0 });
    if (r.code === 0) return null;
    return { text: 'Not removed', detail: `git did not remove it: ${r.stderr.trim()}`, tone: 'warning' };
  }
}

/** Reads everything about one worktree. `around` is asked for last. */
async function look(run: Run, w: Worktree, around: () => Promise<Around>): Promise<Facts> {
  const [loss, active] = await Promise.all([wouldLose(run, w.path).catch((e: unknown) => failed(e instanceof Error ? e.message : String(e))), lastActive(run, w.path)]);
  const { used, unsure } = inUse(w, await around());
  return { w, name: basename(w.path), used, loss: loss ?? unsure, active };
}

/** When it was last committed in or switched: git writes its log then. */
async function lastActive(run: Run, path: string): Promise<number | null> {
  const dir = await gitDir(run, path);
  for (const file of dir ? ['logs/HEAD', 'HEAD'] : []) {
    try {
      return statSync(join(dir!, file)).mtimeMs;
    } catch {
      // The next one.
    }
  }
  return null;
}
