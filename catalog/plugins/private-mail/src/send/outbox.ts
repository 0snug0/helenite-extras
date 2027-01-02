// Sends what was written: through Resend, or as a draft in the user's Gmail. A message that fails stays a draft, with the reason.
import type { GmailApi } from 'helenite';
import { createHash } from 'node:crypto';
import type { MailStore } from '../store/db';
import type { SendSettings } from '../store/settings';
import type { Relay } from '../store/types';
import { finishDraft, saveDraft, type Draft } from './drafts';
import { readAnswer, type ResendAnswer, type ResendMail, type ResendRequest } from './resend';
import { fromAddress, recipients, threadOf } from './text';

export interface Problem {
  text: string;
  /** It is put right on the settings screen. */
  settings?: boolean;
}

export type Sent = { out: Draft } | { problem: Problem };

export interface OutboxDeps {
  store(): MailStore | null;
  settings(): SendSettings;
  relay(): Relay;
  gmail(): GmailApi;
  /** The Resend accounts this project may use. */
  resendAccounts(): Promise<{ id: string }[]>;
  /** Runs `send` of the account type. */
  resend(account: string, request: ResendRequest): Promise<ResendAnswer>;
  /** Shows a page in the browser. */
  open(url: string): void;
}

class SendError extends Error {
  constructor(message: string, readonly settings = false) {
    super(message);
  }
}

const codeOf = (e: unknown) => String((e as { code?: unknown } | null)?.code ?? '');
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
const sentence = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);

/** What is missing before a message can go out, per field. */
export function missing(d: Draft): { to?: string; subject?: string; text?: string } {
  const { addresses, wrong } = recipients(d.to);
  return {
    ...(wrong !== null ? { to: `“${wrong}” is not an email address.` } : !addresses.length && { to: 'Add an address.' }),
    ...(!d.subject.trim() && { subject: 'Add a subject.' }),
    ...(!d.text.trim() && { text: 'Write a message.' }),
  };
}

export class Outbox {
  /** What is going out now, so that it cannot be sent twice. */
  readonly sending = new Map<string, Promise<Sent>>();
  /** Why the last try failed, until the next one. */
  readonly problems = new Map<string, Problem>();

  constructor(private deps: OutboxDeps) {}

  /** Never rejects. */
  send(draft: Draft): Promise<Sent> {
    const running = this.sending.get(draft.id);
    if (running) return running;
    this.problems.delete(draft.id);
    const sent = this.run(draft)
      .catch((e): Sent => {
        const problem: Problem = { text: messageOf(e), ...(e instanceof SendError && e.settings && { settings: true }) };
        this.problems.set(draft.id, problem);
        return { problem };
      })
      .finally(() => this.sending.delete(draft.id));
    this.sending.set(draft.id, sent);
    return sent;
  }

  /** Shows a draft in Gmail. Only a page of Google is ever opened. */
  openInGmail(d: Draft): void {
    if (d.webUrl && /^https:\/\/(?:[\w-]+\.)*google\.com\//.test(d.webUrl)) this.deps.open(d.webUrl);
  }

  private async run(d: Draft): Promise<Sent> {
    const store = this.deps.store();
    if (!store) throw new SendError('The mail of this project is closed.');
    const first = Object.values(missing(d))[0];
    if (first) throw new SendError(first);
    // Kept first, whatever happens next.
    saveDraft(store, d);
    const { via } = this.deps.settings();
    if (via === 'none') throw new SendError('Sending is not set up.', true);
    if (via === 'resend') {
      await this.byResend(store, d);
      return { out: finishDraft(store, d, 'sent') };
    }
    const out = finishDraft(store, d, 'gmail', await this.byGmail(store, d));
    this.openInGmail(out);
    return { out };
  }

  private thread(store: MailStore, d: Draft): { inReplyTo?: string; references?: string } {
    const source = d.kind === 'reply' && d.sourceId ? store.get(d.sourceId) : null;
    return source ? threadOf(source) : {};
  }

  /** The Helenite address that answers go to. Undefined: none is on. */
  private async replyTo(store: MailStore, d: Draft): Promise<string | undefined> {
    const source = d.sourceId ? store.get(d.sourceId) : null;
    if (source) return source.sentTo;
    try {
      const { addresses } = await this.deps.relay().info();
      return addresses.find((a) => a.alias === null && a.on)?.address;
    } catch (e) {
      if (codeOf(e) === 'signed-out') return undefined;
      // Sent without it, the answers could go to an address that nobody reads.
      throw new SendError(`Your Helenite address for the answers could not be looked up, so nothing was sent. ${sentence(messageOf(e))}`);
    }
  }

  private async byResend(store: MailStore, d: Draft): Promise<void> {
    const from = fromAddress(this.deps.settings().resendFrom);
    if ('problem' in from) throw new SendError(from.problem, true);
    const [account] = await this.deps.resendAccounts();
    if (!account) throw new SendError('This project has no Resend key. Add one.', true);
    const replyTo = await this.replyTo(store, d);
    const { inReplyTo, references } = this.thread(store, d);
    const mail: ResendMail = {
      from: from.from,
      to: recipients(d.to).addresses,
      subject: d.subject.trim(),
      text: d.text,
      ...(replyTo && { reply_to: replyTo }),
      ...(inReplyTo && { headers: { 'In-Reply-To': inReplyTo, References: references! } }),
    };
    // The same message again is the same key, so a second try after no answer does not send it twice. A changed one is another.
    const once = createHash('sha256').update(JSON.stringify([d.key, mail])).digest('hex');
    const again = 'It may have been sent. You can send it again: unchanged, and within a day, it does not go out twice.';
    let answer: ResendAnswer;
    try {
      answer = await this.deps.resend(account.id, { once, mail });
    } catch (e) {
      const why = messageOf(e);
      // Helenite's own refusals, from before anything was sent.
      if (/reconnected|not available|not loaded|has expired|^secret /.test(why)) throw new SendError(`The Resend key cannot be used: ${sentence(why)}`, true);
      throw new SendError(`Resend did not answer. ${again}`);
    }
    const wrong = readAnswer(answer);
    if (wrong) throw new SendError(wrong.unsure ? `Resend had a problem: ${sentence(wrong.message)} ${again}` : `Resend did not send it: ${sentence(wrong.message)}`, wrong.key);
  }

  private async byGmail(store: MailStore, d: Draft): Promise<string> {
    const { account } = this.deps.settings();
    try {
      const made = await this.deps.gmail().createDraft({ ...(account && { account }), to: recipients(d.to).addresses, subject: d.subject.trim(), text: d.text, ...this.thread(store, d) });
      return made.webUrl;
    } catch (e) {
      const code = codeOf(e);
      const text = sentence(messageOf(e));
      throw new SendError(code === 'offline' ? `${text} The draft may be in your Gmail already.` : text, code === 'choose-account');
    }
  }
}
