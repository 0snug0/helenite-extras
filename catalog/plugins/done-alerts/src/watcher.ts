// Holds a finish for ten seconds, then decides whether to say so.
import { wanted, type Note, type Settings } from './rules';
import { settle, step, type Sessions, type StatusChange } from './tracker';

export const WAIT_MS = 10_000;

export interface Helper { sessionId: string; status: string }

export interface WatcherDeps {
  now(): number;
  /** Runs `run` after `ms`; the result cancels it. */
  later(run: () => void, ms: number): () => void;
  helpers(): Promise<readonly Helper[]>;
  inFront(): boolean;
  settings(): Settings;
  /** The session's note, read when asked: it can be written a moment after the session starts. */
  note(sessionId: string): Promise<Note | null>;
  notify(change: StatusChange, note: Note | null, worked: number): void;
}

export class Watcher {
  private sessions: Sessions = new Map();
  /** Finishes waiting out their ten seconds, by session: any later event of the session cancels its own. */
  private pending = new Map<string, { cancel: () => void }>();

  constructor(private deps: WatcherDeps) {}

  status(change: StatusChange): void {
    const { sessions, finished } = step(this.sessions, change, this.deps.now());
    this.sessions = sessions;
    this.drop(change.sessionId);
    if (finished === undefined) return;
    const held = { cancel: () => {} };
    this.pending.set(change.sessionId, held);
    held.cancel = this.deps.later(() => void this.confirm(change, finished, held), WAIT_MS);
  }

  stop(): void {
    for (const id of [...this.pending.keys()]) this.drop(id);
  }

  private drop(sessionId: string): void {
    this.pending.get(sessionId)?.cancel();
    this.pending.delete(sessionId);
  }

  private async confirm(change: StatusChange, worked: number, held: object): Promise<void> {
    const id = change.sessionId;
    const current = () => this.pending.get(id) === held;
    const helpers = await this.deps.helpers().catch(() => []);
    if (!current()) return;
    // Not over: the session goes on when its helpers report back, and says so with another finish.
    if (helpers.some((h) => h.sessionId === id && h.status === 'running')) return void this.pending.delete(id);
    const settings = this.deps.settings();
    const note = await this.deps.note(id).catch(() => null);
    if (!current()) return;
    this.pending.delete(id);
    this.sessions = settle(this.sessions, id);
    if (wanted(settings, note, worked) && !this.deps.inFront()) this.deps.notify(change, note, worked);
  }
}
