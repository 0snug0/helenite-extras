// What the store holds. The tables are in `schema.ts`; the code sees these shapes.
import type { mail } from 'helenite';

/** Helenite's mail calls. Always reached as `plugin.mailbox.relay`, so a test can put a fake in its place. */
export type Relay = typeof mail;
export type Waiting = Awaited<ReturnType<Relay['waiting']>>[number];

export interface Person {
  name: string;
  address: string;
}

/** What is read out of the raw message. All of it is the sender's word: nothing here is checked. */
export interface Parsed {
  /** Null: the message has none. In angle brackets, as sent. */
  messageId: string | null;
  inReplyTo: string | null;
  /** The ids in References, oldest first. */
  references: string[];
  /** Every Auto-Submitted header. `[]`: the message has none; `['']`: it has an empty one. */
  autoSubmitted: string[];
  /** Everybody in every From header. A message that may run a command has exactly one. */
  from: Person[];
  to: Person[];
  cc: Person[];
  /** The Date header in milliseconds. Null: missing, or not a date. */
  date: number | null;
  subject: string;
  /** The plain text, taken from the HTML when that is all there is. */
  text: string;
  /** From a mailing list: it has a List-Id or List-Unsubscribe header. */
  list: boolean;
  /** It could not be parsed: only the raw bytes are good. */
  unreadable: boolean;
}

/** A message as the store gives it. Its raw bytes, with the HTML and attachments, come from `store.raw(id)`. */
export interface Message extends Parsed {
  /** helenite.app's id. */
  id: string;
  /** The Helenite address it arrived at. */
  sentTo: string;
  /** The envelope's sender: not always the one in From, and empty for a bounce. */
  envelopeFrom: string;
  /** When it arrived, in milliseconds. */
  at: number;
  size: number;
  /** What the receiving server found. */
  auth: Waiting['auth'];
  spam: boolean;
  /** A rule says to forward it, and that could not be done. */
  unforwarded: boolean;
  /** The bundle it was put in. Null: not decided, or its own row. */
  bundle: string | null;
  threadId: string;
  pinned: boolean;
  snoozedUntil: number | null;
  doneAt: number | null;
  openedAt: number | null;
}

/** `unknown`: helenite.app could not be reached while sending, so it may have been sent. */
export type AnswerState = 'sending' | 'sent' | 'failed' | 'unknown';

/**
 * How the last check went. `error` is anything but the three states with a screen of their own; `never`: not checked yet.
 */
export type CheckState = 'never' | 'ok' | 'signed-out' | 'offline' | 'blocked' | 'error';

export interface CheckStatus {
  state: CheckState;
  /** A sentence to show, when the state is not `ok`. */
  message: string;
  /** When mail was last checked with success, in milliseconds. */
  checkedAt: number | null;
}
