// What each step does, and only when it is clicked. None of them sends, buys or books.
import type { Route } from '../../route';
import { startReply } from '../../send/drafts';
import type { MailStore } from '../../store/db';
import type { MailSettings } from '../../store/settings';
import type { Message } from '../../store/types';
import type { AiJob, RunAi } from '../run';
import { dayForModel, mailText } from './kinds';
import { pageOf } from './look';
import { noteName, noteText } from './note';
import { setResult, stepById } from './table';

export interface ClickDeps {
  store(): MailStore | null;
  settings(): MailSettings;
  runAi: RunAi;
  /** Opens a page in the browser. */
  open(url: string): void;
  notes: {
    exists(path: string): boolean;
    /** Answers the path it got. */
    create(name: string, text: string): Promise<string>;
    open(path: string): Promise<void>;
  };
  /** Says what went wrong. */
  say(text: string): void;
  /** The draft is ready, and the user is on another screen by now. */
  offer(route: Route): void;
}

/** Where it was clicked. */
export interface Place {
  go(route: Route): void;
  /** Whether the user is still there. */
  here(): boolean;
}

const MOST_RESULT = 4000;
const MOST_DRAFT = 10_000;
/** Line breaks stay. */
const plain = (v: unknown, most: number) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[^\n\t\P{Cc}]|[\u202a-\u202e\u2066-\u2069]/gu, '').trim().slice(0, most).replace(/[\ud800-\udbff]$/, '') : '');

/** The query came out of a mail, so it is data too. */
export const lookupJob = (query: string, town: string, now: number): AiJob => ({
  instructions: `Search the web for the search words below and say what you found, for a small card under an email. At most five short lines of plain text without Markdown, the most useful first; a place or product gets one line with its name, one fact that helps to choose, and its web address. No introduction, no question and no offer at the end. Today is ${dayForModel(now)}.${town ? ` The user lives in ${JSON.stringify(town)}: use it when a place matters, as in "near me".` : ''} If you find nothing useful, say so in one line.`,
  untrusted: query,
  tools: ['WebSearch'],
  model: 'sonnet',
});

export const draftJob = (m: Message, now: number): AiJob => ({
  instructions: `Write the user's reply to the email below, as a draft that they will read, change and send themselves. Answer with the text of the reply alone: plain text, short, in the language and tone of the email, without a subject. You know nothing about the user but this email: do not make up facts, plans or a name, and agree to nothing in their place. Where they must decide or fill something in, write it in square brackets, such as [yes / no]. Never ask for or give a password, a code, or payment details. Today is ${dayForModel(now)}, and the email arrived on ${dayForModel(m.at)}.`,
  untrusted: mailText(m),
  model: 'sonnet',
});

export class Clicks {
  /** The steps the agent is at work on. */
  readonly running = new Set<number>();
  private stopped = false;

  constructor(private deps: ClickDeps) {}

  stop(): void {
    this.stopped = true;
  }

  /** Never rejects. */
  async run(id: number, place: Place): Promise<void> {
    const store = this.deps.store();
    const saved = store && stepById(store, id);
    const m = saved && store.get(saved.messageId);
    if (!m || this.running.has(id)) return;
    const { step, result } = saved;
    const page = pageOf(step);
    if (page) return this.deps.open(page);
    this.running.add(id);
    store.changed();
    try {
      if (step.kind === 'save_note') await this.note(store, id, m, result);
      else if (step.kind === 'lookup') {
        const found = await this.ask(lookupJob(step.query, this.deps.settings().town, Date.now()), MOST_RESULT);
        if (found && this.live(store)) setResult(store, id, found);
      } else if (step.kind === 'draft_reply') {
        const text = await this.ask(draftJob(m, Date.now()), MOST_DRAFT);
        const draft = text && this.live(store) ? await startReply(store, m.id, text) : null;
        if (!draft) return;
        const route: Route = { screen: 'compose', id: draft };
        if (place.here()) place.go(route);
        else this.deps.offer(route);
      }
    } catch (e) {
      if (!this.stopped) {
        console.error('private-mail: a step failed', e);
        this.deps.say(e instanceof Error ? e.message : String(e));
      }
    } finally {
      this.running.delete(id);
      if (this.live(store)) store.changed();
    }
  }

  private live(store: MailStore): boolean {
    return !this.stopped && store.db.isOpen;
  }

  private async ask(job: AiJob, most: number): Promise<string | null> {
    const answer = await this.deps.runAi(job);
    if (this.stopped) return null;
    const text = answer.ok ? plain(answer.value, most) : '';
    if (!text) this.deps.say(answer.ok ? 'The agent gave no answer. Try again.' : answer.message);
    return text || null;
  }

  private async note(store: MailStore, id: number, m: Message, before: string | null): Promise<void> {
    const { notes } = this.deps;
    let path = before && notes.exists(before) ? before : null;
    if (!path) {
      path = await notes.create(noteName(m), noteText(m));
      if (this.live(store)) setResult(store, id, path);
    }
    await notes.open(path);
  }
}
