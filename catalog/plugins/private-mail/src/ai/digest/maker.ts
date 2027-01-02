// Makes a digest when the newest day has newsletters that no digest covers yet, at most once an hour.
import type { MailStore } from '../../store/db';
import type { RunAi } from '../run';
import { historyOf, newestNewsletters } from './history';
import { digestJob, readDigest } from './job';
import { digests, saveDigest } from './table';

export const EVERY_MS = 3_600_000;
/** Mail comes in one by one: a digest waits until it has been quiet, so that it covers all of it. */
export const QUIET_MS = 10_000;

export interface DigestDeps {
  store(): MailStore | null;
  aiOn(): boolean;
  runAi: RunAi;
  /** Resolves once Claude Code had the time to start. */
  ready: Promise<void>;
}

export class DigestMaker {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private working = false;
  private stopped = false;
  /** The last try, also one that failed. */
  private tried = 0;

  constructor(private deps: DigestDeps) {}

  stop(): void {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  /** Mail or a mark on it changed. */
  changed(): void {
    this.later(QUIET_MS);
  }

  private later(ms: number): void {
    clearTimeout(this.timer);
    if (!this.stopped) this.timer = setTimeout(() => void this.check(), ms);
  }

  private async check(): Promise<void> {
    // It looks again when it is done.
    if (this.working) return;
    this.working = true;
    try {
      await this.deps.ready;
      if (await this.make()) this.later(QUIET_MS);
    } catch (e) {
      if (!this.stopped) console.error('private-mail: no digest could be made', e);
    } finally {
      this.working = false;
    }
  }

  /** Whether it asked the agent: mail can have come meanwhile. */
  private async make(): Promise<boolean> {
    const store = this.deps.store();
    if (this.stopped || !store || !this.deps.aiOn()) return false;
    const now = Date.now();
    const mail = newestNewsletters(store, now);
    const made = digests(store);
    const covered = new Set(made.flatMap((d) => d.covers));
    if (mail.every((m) => covered.has(m.id))) return false;
    const history = historyOf(store);
    if (!history.size) return false;
    const wait = Math.max(this.tried, made[0]?.at ?? 0) + EVERY_MS - now;
    if (wait > 0) {
      // No longer than an hour, also after the clock was set back.
      this.later(Math.min(wait, EVERY_MS));
      return false;
    }
    this.tried = now;
    const answer = await this.deps.runAi(digestJob(mail, history));
    if (this.stopped || !store.db.isOpen || !this.deps.aiOn()) return false;
    const picked = answer.ok ? readDigest(answer.value, mail) : null;
    if (picked) saveDigest(store, { ...picked, at: now, covers: mail.map((m) => m.id) });
    else if (answer.ok || answer.code !== 'off') console.info(`private-mail: no digest: ${answer.ok ? 'the answer could not be used' : answer.message}`);
    return true;
  }
}
