// Asks the agent for steps when a message arrives. It can only save rows of the six kinds.
import { bundleOf, bundleRules, NEWSLETTERS, PURCHASES } from '../../bundles';
import { isListed } from '../../commands/check';
import type { MailStore } from '../../store/db';
import type { MailSettings } from '../../store/settings';
import type { Message } from '../../store/types';
import type { RunAi } from '../run';
import { readSteps, stepsJob } from './kinds';
import { saveSteps, stepsOf } from './table';

export interface MakerDeps {
  store(): MailStore | null;
  settings(): MailSettings;
  runAi: RunAi;
  /** Resolves once Claude Code had the time to start. */
  ready: Promise<void>;
}

/** Whether a message gets steps at all: not a newsletter, spam or a command, nor one that only looks like a command. */
export function wantsSteps(store: MailStore, m: Message, senders: readonly string[]): boolean {
  if (m.spam || m.unreadable || m.doneAt !== null || isListed(m, senders) || store.commands().has(m.id)) return false;
  const bundle = bundleOf(m, bundleRules(store));
  // A shop's receipt can carry a mailing list's headers.
  return bundle !== NEWSLETTERS && (!m.list || bundle === PURCHASES);
}

export class Maker {
  private waiting: string[] = [];
  private working: Promise<void> | null = null;
  private stopped = false;

  constructor(private deps: MakerDeps) {}

  stop(): void {
    this.stopped = true;
  }

  /** For a message that was just saved. Resolves when no message waits any more, and never rejects. */
  arrived(id: string): Promise<void> {
    if (!this.deps.settings().aiOn) return Promise.resolve();
    this.waiting.push(id);
    return (this.working ??= this.work().finally(() => (this.working = null)));
  }

  /** One job at a time, asked for only when the last is over: after a week away, a command does not wait behind all the mail. */
  private async work(): Promise<void> {
    await this.deps.ready;
    for (let id = this.waiting.pop(); id && !this.stopped; id = this.waiting.pop()) {
      try {
        await this.make(id);
      } catch (e) {
        if (!this.stopped) console.error('private-mail: no steps could be made for a message', e);
      }
    }
  }

  private async make(id: string): Promise<void> {
    const store = this.deps.store();
    const m = store?.get(id);
    if (!store || !m || !this.deps.settings().aiOn || !wantsSteps(store, m, this.deps.settings().senders) || stepsOf(store, id).length) return;
    const answer = await this.deps.runAi(stepsJob(m));
    if (this.stopped || !store.db.isOpen || !this.deps.settings().aiOn) return;
    if (answer.ok) saveSteps(store, id, readSteps(answer.value, m));
    else if (answer.code !== 'off') console.info(`private-mail: no steps for a message: ${answer.message}`);
  }
}
