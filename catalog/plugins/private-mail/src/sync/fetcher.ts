// Takes waiting mail from helenite.app. It holds the only copy until `kept`, so that is called only for what is on the disk.
import type { Mailbox } from '../store/mailbox';
import type { CheckState, CheckStatus, Waiting } from '../store/types';
import { parseMail } from './parse';

/** helenite.app's limit for one `kept` call. */
const KEPT_AT_ONCE = 100;

/** The `meta` key for how many addresses were on at the last check. */
export const ADDRESSES_ON = 'addresses-on';

const codeOf = (e: unknown) => (e as { code?: unknown } | null)?.code;
const OWN_STATE: readonly unknown[] = ['signed-out', 'offline', 'blocked'] satisfies CheckState[];

function failure(e: unknown, before: CheckStatus): CheckStatus {
  const code = codeOf(e);
  return {
    state: OWN_STATE.includes(code) ? (code as CheckState) : 'error',
    message: e instanceof Error ? e.message : String(e),
    checkedAt: before.checkedAt,
  };
}

export class Fetcher {
  private running: Promise<void> | null = null;
  private again = false;
  private stopped = false;

  constructor(private mailbox: Mailbox) {}

  /** Fetches what waits. One at a time: a call while one runs makes it go round once more. */
  run(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = this.loop().finally(() => (this.running = null));
    return this.running;
  }

  stop(): void {
    this.stopped = true;
  }

  private async loop(): Promise<void> {
    do {
      this.again = false;
      try {
        await this.once();
      } catch (e) {
        if (!this.stopped) console.error('private-mail: checking for mail failed', e);
      }
    } while (this.again && !this.stopped);
  }

  private async once(): Promise<void> {
    const { relay, store } = this.mailbox;
    if (this.stopped || !store || this.mailbox.home().state !== 'here') return;
    let problem: unknown;
    try {
      problem = await this.take(await relay.waiting());
      if (this.stopped) return;
      const { blocked, addresses } = await relay.info();
      if (this.stopped) return;
      store.setMeta(ADDRESSES_ON, String(addresses.filter((a) => a.on).length));
      if (blocked) problem ??= Object.assign(new Error('helenite.app has stopped the mail of this account.'), { code: 'blocked' });
    } catch (e) {
      problem = e;
    }
    if (this.stopped) return;
    store.setStatus(problem ? failure(problem, store.status()) : { state: 'ok', message: '', checkedAt: Date.now() });
  }

  /** Saves each message, then says so. Answers the first problem, if any: one bad message does not hold up the others. */
  private async take(waiting: Waiting[]): Promise<unknown> {
    const { relay, store } = this.mailbox;
    let problem: unknown;
    let saved: string[] = [];
    const tellKept = async () => {
      const ids = saved;
      saved = [];
      if (ids.length) await relay.kept(ids);
    };
    for (const mail of waiting) {
      if (this.stopped || !store) return problem;
      try {
        // One that is here already came again because `kept` failed. Say it again, or it waits forever.
        if (!store.has(mail.id)) {
          const raw = await relay.read(mail.id);
          const parsed = await parseMail(raw);
          if (this.stopped) return problem;
          if (store.add(mail, parsed, raw)) this.mailbox.arrived(mail.id);
        }
        saved.push(mail.id);
      } catch (e) {
        // Another window of this project can have taken it since.
        if (codeOf(e) === 'not-found') continue;
        problem ??= e;
        if (OWN_STATE.includes(codeOf(e))) break;
      }
      if (saved.length === KEPT_AT_ONCE) await tellKept();
    }
    await tellKept();
    return problem;
  }
}
