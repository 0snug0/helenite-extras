// The `command` and `answer` tables. Each write is on the disk before what it announces happens, so a restart repeats nothing.
import type { MailStore } from '../store/db';
import type { AnswerState, Message } from '../store/types';

export type Kind = 'ticket' | 'ask' | 'reply';

export interface Command {
  kind: Kind;
  state: 'running' | 'done' | 'failed';
  reason: string | null;
  /** The tickets it filed. */
  tickets: string[];
}

export interface Answer {
  id: number;
  threadId: string;
  /** The message it answers. */
  commandId: string;
  from: string;
  subject: string;
  text: string;
  state: AnswerState;
  reason: string | null;
  at: number;
}

export const STOPPED = 'Stopped before it finished';

const toAnswer = (r: Record<string, any>): Answer => ({
  id: r.id, threadId: r.thread_id, commandId: r.command_id, from: r.from_address, subject: r.subject, text: r.text, state: r.state, reason: r.reason, at: r.at,
});

/** The thread of the answer this message replies to, or null: In-Reply-To first, then References from the newest. */
export function answeredThread(store: MailStore, m: Message): string | null {
  const find = store.db.prepare('SELECT thread_id FROM answer WHERE message_id = ?');
  for (const id of [m.inReplyTo, ...m.references.slice(-50).reverse()]) {
    const row = id ? find.get(id) : undefined;
    if (row) return row.thread_id as string;
  }
  return null;
}

/** Takes a command, once. False: its Message-ID ran already. */
export function claim(store: MailStore, m: Message, kind: Kind, threadId: string, now = Date.now()): boolean {
  const taken = store.transaction(() => {
    const { changes } = store.db
      .prepare("INSERT INTO command (id, message_id, kind, state, at) VALUES (?, ?, ?, 'running', ?) ON CONFLICT DO NOTHING")
      .run(m.id, m.messageId, kind, now);
    if (changes) store.db.prepare('UPDATE message SET thread_id = ? WHERE id = ?').run(threadId, m.id);
    return !!changes;
  });
  if (taken) store.changed();
  return taken;
}

/** Saves how a command went together with its answer, which is then ready to go. */
export function finish(store: MailStore, m: Message, end: { text: string; subject: string; reason?: string; tickets?: string[] }, now = Date.now()): number {
  const id = store.transaction(() => {
    store.db.prepare('UPDATE command SET state = ?, reason = ?, ticket_id = ? WHERE id = ?').run(end.reason ? 'failed' : 'done', end.reason ?? null, end.tickets?.join(' ') ?? null, m.id);
    return store.db
      .prepare("INSERT INTO answer (thread_id, command_id, from_address, subject, text, state, at) SELECT thread_id, id, sent_to, ?, ?, 'sending', ? FROM message WHERE id = ?")
      .run(end.subject, end.text, now, m.id).lastInsertRowid;
  });
  store.changed();
  return Number(id);
}

export function setSent(store: MailStore, answer: number, state: AnswerState, more: { messageId?: string; reason?: string } = {}): void {
  store.db.prepare('UPDATE answer SET state = ?, message_id = ?, reason = ? WHERE id = ?').run(state, more.messageId ?? null, more.reason ?? null, answer);
  store.changed();
}

/**
 * What was at work when Helenite closed is over. Another window of this project can still be at it: it then writes its own
 * end over this one.
 */
export function recover(store: MailStore): void {
  const commands = store.db.prepare("UPDATE command SET state = 'failed', reason = ? WHERE state = 'running'").run(STOPPED).changes;
  const answers = store.db.prepare("UPDATE answer SET state = 'unknown' WHERE state = 'sending'").run().changes;
  if (commands || answers) store.changed();
}

export function commandOf(store: MailStore, id: string): Command | null {
  const r = store.db.prepare('SELECT kind, state, reason, ticket_id FROM command WHERE id = ?').get(id) as Record<string, any> | undefined;
  return r ? { kind: r.kind, state: r.state, reason: r.reason, tickets: r.ticket_id ? r.ticket_id.split(' ') : [] } : null;
}

/** The answers in a thread, oldest first. */
export const answersIn = (store: MailStore, threadId: string): Answer[] =>
  store.db.prepare('SELECT * FROM answer WHERE thread_id = ? ORDER BY at, id').all(threadId).map(toAnswer);
