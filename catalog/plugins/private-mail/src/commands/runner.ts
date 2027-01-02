// Runs the commands that come by mail, each once, and emails the answer to the user.
import type { RunAi } from '../ai/run';
import type { MailStore } from '../store/db';
import type { MailSettings } from '../store/settings';
import type { Message, Relay } from '../store/types';
import { askJob, history } from './ask';
import { headersOnce, isListed, refusal } from './check';
import { answeredThread, claim, finish, recover, setSent, type Kind } from './table';
import { answerSubject, answerThread, isTicket, wordsOf } from './text';
import { fileTicket } from './ticket';

export interface CommandDeps {
  store(): MailStore | null;
  settings(): MailSettings;
  relay(): Relay;
  runAi: RunAi;
  /** The work queue plugin, if it is on. */
  queue(): unknown;
  project: { cwd: string; configDir: string };
  /** Resolves once the plugins a command needs had the time to start. */
  ready: Promise<void>;
}

interface End {
  text: string;
  /** Why it failed. */
  reason?: string;
  tickets?: string[];
}

/** helenite.app takes 256 KiB, and a character is at most 4 bytes. */
const MOST_TEXT = 60_000;

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
const failed = (reason: string): End => ({ text: `This could not be done. ${reason}`, reason });

export class Commands {
  private stopped = false;

  constructor(private deps: CommandDeps) {
    const store = deps.store();
    if (store) recover(store);
  }

  /** What is at work is not marked: the next start says that it was cut short. */
  stop(): void {
    this.stopped = true;
  }

  /** For a message that was just saved. Runs it when it is a command, and never rejects. */
  async arrived(id: string): Promise<void> {
    try {
      const store = this.deps.store();
      const m = store?.get(id);
      if (!store || !m || !isListed(m, this.deps.settings().senders)) return;
      const once = await headersOnce(store.raw(id) ?? new Uint8Array());
      if (!this.live(store)) return;
      const why = refusal(m, this.deps.settings(), once);
      if (why) return console.info(`private-mail: a message from a listed address ran no command: ${why}`);
      const thread = answeredThread(store, m);
      const kind: Kind = thread ? 'reply' : isTicket(m.subject) ? 'ticket' : 'ask';
      if (!claim(store, m, kind, thread ?? m.threadId)) return console.info('private-mail: a message ran no command: its Message-ID ran before');
      await this.run(store, store.get(id)!, kind);
    } catch (e) {
      if (!this.stopped) console.error('private-mail: a command failed', e);
    }
  }

  private live(store: MailStore): boolean {
    return !this.stopped && store.db.isOpen;
  }

  private async run(store: MailStore, m: Message, kind: Kind): Promise<void> {
    await this.deps.ready;
    if (!this.live(store)) return;
    const end = await (kind === 'ticket' ? this.ticket(m) : this.ask(store, m)).catch((e) => failed(messageOf(e)));
    if (!this.live(store)) return;
    const answer = { from: m.sentTo, subject: answerSubject(m.subject), text: end.text.slice(0, MOST_TEXT), ...answerThread(m) };
    await this.send(store, finish(store, m, { ...end, ...answer }), answer);
  }

  private async ticket(m: Message): Promise<End> {
    // It waited for its turn: the switch can be off by now, and drafting a ticket is a model at work too.
    if (!this.deps.settings().aiOn) return failed('AI is off in Private Mail’s settings.');
    const tickets = await fileTicket(this.deps.queue(), wordsOf(m));
    return { text: `Created ${tickets.join(', ')}.`, tickets };
  }

  private async ask(store: MailStore, m: Message): Promise<End> {
    const result = await this.deps.runAi(askJob(wordsOf(m), history(store, m), this.deps.project));
    if (!result.ok) return failed(result.message);
    const text = typeof result.value === 'string' ? result.value.trim() : '';
    return text ? { text } : failed('The agent gave no answer.');
  }

  /** Once. It is never tried again: the first try may have gone out. */
  private async send(store: MailStore, id: number, answer: Parameters<Relay['send']>[0]): Promise<void> {
    let messageId: string;
    try {
      ({ messageId } = await this.deps.relay().send(answer));
    } catch (e) {
      const unsure = (e as { code?: unknown } | null)?.code === 'offline';
      if (this.live(store)) setSent(store, id, unsure ? 'unknown' : 'failed', { reason: messageOf(e) });
      return;
    }
    if (this.live(store)) setSent(store, id, 'sent', { messageId });
  }
}
