// One cache over the GitHub account and git calls (gh.ts) for the view, the widgets and the status bar. Keyed by repository folder,
// de-duplicates calls in flight and tells subscribers when data changes.
import * as gh from './gh';
import type { GhContext } from './gh';
import type { CommitDetail, CommitSummary, PrState, PullDetail, PullSummary } from './parse';

/** The calls the store makes; tests give it fakes. */
export interface Source {
  listPulls: typeof gh.listPulls;
  getPull: typeof gh.getPull;
  currentPull: typeof gh.currentPull;
  listCommits: typeof gh.listCommits;
  getCommit: typeof gh.getCommit;
  currentBranch: typeof gh.currentBranch;
}

interface Entry {
  data?: unknown;
  at: number;
  promise?: Promise<unknown>;
}

export interface FetchOptions {
  /** Skip the cache and fetch again. */
  force?: boolean;
}

export const FRESH_MS = 30_000;

export class GithubStore {
  private entries = new Map<string, Entry>();
  private listeners = new Set<() => void>();

  constructor(private source: Source = gh, private now: () => number = Date.now) {}

  /** Calls `fn` whenever cached data changes. Returns the function that stops it. */
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  getPulls(c: GhContext, state: PrState, limit: number, o?: FetchOptions): Promise<PullSummary[]> {
    return this.load(c, `pulls:${state}:${limit}`, () => this.source.listPulls(c, state, limit), o);
  }

  getCommits(c: GhContext, limit: number, o?: FetchOptions): Promise<CommitSummary[]> {
    return this.load(c, `commits:${limit}`, () => this.source.listCommits(c, limit), o);
  }

  getPull(c: GhContext, number: number, o?: FetchOptions): Promise<PullDetail> {
    return this.load(c, `pull:${number}`, () => this.source.getPull(c, number), o);
  }

  getCommit(c: GhContext, sha: string, o?: FetchOptions): Promise<CommitDetail> {
    return this.load(c, `commit:${sha}`, () => this.source.getCommit(c, sha), o);
  }

  /** The pull request of the checked-out branch, or null. */
  currentPull(c: GhContext, o?: FetchOptions): Promise<PullSummary | null> {
    return this.load(c, 'current-pull', () => this.source.currentPull(c), o);
  }

  currentBranch(c: GhContext, o?: FetchOptions): Promise<string> {
    return this.load(c, 'branch', () => this.source.currentBranch(c), o);
  }

  /** The cached value, without fetching. */
  peek<T>(c: GhContext, key: string): T | undefined {
    return this.entries.get(this.keyOf(c, key))?.data as T | undefined;
  }

  /** Forgets what is cached for a repository folder (all folders when none is given) and notifies. */
  invalidate(c?: GhContext): void {
    for (const k of [...this.entries.keys()]) {
      if (!c || k.startsWith(`${c.cwd}\n`)) this.entries.delete(k);
    }
    this.notify();
  }

  private keyOf(c: GhContext, key: string): string {
    return `${c.cwd}\n${c.account}|${c.repo}\n${key}`;
  }

  private load<T>(c: GhContext, key: string, fetch: () => Promise<T>, o?: FetchOptions): Promise<T> {
    const id = this.keyOf(c, key);
    const hit = this.entries.get(id);
    if (hit?.promise) return hit.promise as Promise<T>;
    if (hit && !o?.force && this.now() - hit.at < FRESH_MS) return Promise.resolve(hit.data as T);
    const entry: Entry = { data: hit?.data, at: hit?.at ?? 0 };
    const promise = fetch().then(
      (data) => {
        this.entries.set(id, { data, at: this.now() });
        this.notify();
        return data;
      },
      (err: unknown) => {
        // Keep the last good data; a failure is not cached.
        if (entry.data === undefined) this.entries.delete(id);
        else this.entries.set(id, { data: entry.data, at: entry.at });
        throw err;
      },
    );
    entry.promise = promise;
    this.entries.set(id, entry);
    return promise;
  }

  private notify(): void {
    for (const fn of [...this.listeners]) fn();
  }
}

/** The store the whole plugin shares. */
export const store = new GithubStore();
