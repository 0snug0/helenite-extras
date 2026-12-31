// What each provider account used of its free limits today. The last numbers are kept in the project's config folder, with
// their time, for when there is no connection. The limits are the account's, and a day starts at midnight UTC.
import fs from 'node:fs';
import path from 'node:path';
import type { Limit, Online, Provider, Used } from './providers/types';
import type { State } from './state';

export const USAGE_FILE = 'deploy/usage.json';
/** Opening the view again within this time asks nothing. */
const FRESH_MS = 60_000;

export type PlanKind = 'free' | 'paid';

/** One limit, with all that used it. */
export interface LimitUse extends Limit {
  used: number;
  by: Used[];
}
export interface AccountUse {
  provider: string;
  account: string;
  /** What the plan is called there. */
  planName: string;
  plan: PlanKind;
  /** When it was read. Absent: there are no numbers of today. */
  at?: number;
  /** Empty without numbers of today. */
  limits: LimitUse[];
  /** When the limits start again. */
  resets: number;
  reading: boolean;
  /** Why it could not be read the last time. */
  error?: string;
}

interface Kept {
  day: string;
  at: number;
  used: Used[];
}

const dayOf = (now: number) => new Date(now).toISOString().slice(0, 10);
export const resetAt = (now: number): number => Date.parse(`${dayOf(now)}T00:00:00Z`) + 86_400_000;

const usable = (k: any): k is Kept => !!k && typeof k.day === 'string' && typeof k.at === 'number' && Array.isArray(k.used) && k.used.every((u: any) => u && [u.limit, u.part, u.name].every((v) => typeof v === 'string') && typeof u.used === 'number');

export interface UsageDeps {
  root: string;
  configDir: string;
  state: State;
  provider(o: Online): Provider;
  /** Something is being put online now. */
  busy(): boolean;
  changed(): void;
  now?(): number;
}

export class Usage {
  private kept = new Map<string, Kept>();
  private errors = new Map<string, string>();
  private reading = new Map<string, Promise<void>>();
  private readonly file: string;

  constructor(private deps: UsageDeps) {
    this.file = path.join(deps.root, deps.configDir, USAGE_FILE);
    try {
      const read = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (read?.version === 1) for (const [account, k] of Object.entries(read.accounts ?? {})) if (usable(k)) this.kept.set(account, k);
    } catch {
      // Not there or damaged: it is read again.
    }
  }

  private now(): number {
    return this.deps.now?.() ?? Date.now();
  }

  private find(o: Online) {
    try {
      return this.deps.provider(o).usage;
    } catch {
      return undefined;
    }
  }

  /** The accounts that have something online and whose use can be told. */
  private accounts(): Map<string, Online> {
    const out = new Map<string, Online>();
    for (const o of this.deps.state.all()) if (o.at !== undefined && !o.made.removing && !out.has(o.project) && this.find(o)) out.set(o.project, o);
    return out;
  }

  /** `force`: also what was just read. Never fails: what went wrong is in the account's `error`. */
  async refresh(o: { force?: boolean; account?: string } = {}): Promise<void> {
    // Wrangler renews its sign-in while it runs, so two of it are not run at once.
    if (this.deps.busy()) return;
    let before: Promise<void> = Promise.resolve();
    const all: Promise<void>[] = [];
    for (const [account, record] of this.accounts()) {
      if (o.account && account !== o.account) continue;
      const running = this.reading.get(account);
      const kept = this.kept.get(account);
      const now = this.now();
      if (running) before = running;
      else if (o.force || !kept || kept.day !== dayOf(now) || now - kept.at > FRESH_MS) {
        const run = before.then(() => this.read(account, record)).finally(() => {
          this.reading.delete(account);
          this.deps.changed();
        });
        this.reading.set(account, run);
        before = run;
      }
      all.push(before);
    }
    if (this.reading.size) this.deps.changed();
    await Promise.all(all);
  }

  private async read(account: string, record: Online): Promise<void> {
    const day = dayOf(this.now());
    try {
      const used = await this.find(record)!.read(account, day);
      this.kept.set(account, { day, at: this.now(), used });
      this.errors.delete(account);
      this.save();
    } catch (e) {
      this.errors.set(account, (e as Error).message);
    }
  }

  private save(): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify({ version: 1, accounts: Object.fromEntries(this.kept) })}\n`);
    fs.renameSync(tmp, this.file);
  }

  /** Null when nothing online is in this account, or its provider does not tell. */
  account(account: string): AccountUse | null {
    const o = this.accounts().get(account);
    const use = o && this.find(o);
    if (!use) return null;
    const now = this.now();
    const kept = this.kept.get(account);
    const today = kept?.day === dayOf(now) ? kept : undefined;
    const error = this.errors.get(account);
    return {
      provider: this.deps.provider(o).name,
      account,
      planName: use.plan,
      plan: this.deps.state.plans[account] === 'paid' ? 'paid' : 'free',
      ...(today ? { at: today.at } : {}),
      limits: today ? use.limits.map((l) => {
        const by = today.used.filter((u) => u.limit === l.id).sort((a, b) => b.used - a.used);
        return { ...l, by, used: by.reduce((n, u) => n + u.used, 0) };
      }) : [],
      resets: resetAt(now),
      reading: this.reading.has(account),
      ...(error ? { error } : {}),
    };
  }

  /** What the account of this app used, and how much of each limit is the app's. */
  of(o: Online): (AccountUse & { mine: Record<string, number> }) | null {
    if (o.at === undefined || o.made.removing) return null;
    const use = this.find(o);
    const all = use && this.account(o.project);
    if (!all) return null;
    const parts = new Set(use.parts(o, this.deps.state.databases));
    return { ...all, mine: Object.fromEntries(all.limits.map((l) => [l.id, l.by.reduce((n, u) => n + (parts.has(u.part) ? u.used : 0), 0)])) };
  }

  /** Cloudflare does not say which plan an account has, so the user does. */
  async setPlan(account: string, plan: PlanKind): Promise<void> {
    if (plan === 'paid') this.deps.state.plans[account] = 'paid';
    else delete this.deps.state.plans[account];
    await this.deps.state.save();
    this.deps.changed();
  }
}
