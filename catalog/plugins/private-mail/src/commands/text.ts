// The words of a command, and the headers of its answer. Pure.
import { subjectWith } from '../send/text';
import type { Message } from '../store/types';
import { ID } from './check';

const TICKET = /^\s*ticket\s*:\s*/i;
const ANSWERED = /^\s*(?:re|aw|sv|fwd?|wg)\s*:/i;

export const isTicket = (subject: string): boolean => TICKET.test(subject);

/** From here on, all of it is an older message. */
const OLDER = /^\s*(?:-{2,}\s*(?:forwarded message|original message)\s*-{2,}|begin forwarded message:)\s*$/i;
const WROTE = /^\s*on\b.*\bwrote:\s*$/i;

/**
 * What the sender typed, and what their mail program put there: the message they answer or forward. Others may have written
 * that, so an agent gets it as data. It goes by the usual marks, and one it does not know leaves the text with the sender.
 */
export function splitQuoted(text: string): { own: string; quoted: string } {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const own: string[] = [];
  const quoted: string[] = [];
  const isQuote = (line: string) => /^\s*>/.test(line);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    // Programs break "On … wrote:" in two when it is long.
    const wrote = WROTE.test(line) ? 1 : /^\s*on\b/i.test(line) && WROTE.test(`${line} ${lines[i + 1] ?? ''}`) ? 2 : 0;
    const outlook = /^\s*from:\s/i.test(line) && /^\s*(?:sent|date):\s/i.test(lines[i + 1] ?? '');
    // Without ">" under it, nothing says where the older message ends.
    if (OLDER.test(line) || outlook || (wrote && !lines.slice(i + wrote).some(isQuote))) {
      quoted.push(...lines.slice(i));
      break;
    }
    if (wrote) {
      quoted.push(...lines.slice(i, i + wrote));
      i += wrote - 1;
    } else (isQuote(line) ? quoted : own).push(line);
  }
  return { own: own.join('\n').trim(), quoted: quoted.join('\n').trim() };
}

export interface Words {
  /** The sender's own. */
  own: string;
  /** What others may have written. */
  quoted: string;
}

/** The subject counts as the sender's own only when they wrote it: that of an answer or a forward is somebody's. */
export function wordsOf(m: Message): Words {
  const { own, quoted } = splitQuoted(m.text);
  const subject = m.subject.replace(TICKET, '').trim();
  const theirs = ANSWERED.test(subject);
  const join = (parts: string[]) => parts.filter(Boolean).join('\n\n');
  return { own: join([theirs ? '' : subject, own]), quoted: join([theirs ? subject : '', quoted]) };
}

/** helenite.app's limits. */
const SUBJECT = 200;
const IDS_BYTES = 2048;

export function answerSubject(subject: string): string {
  const one = subjectWith('Re', subject.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' '));
  // Never half of a character that takes two.
  return one.slice(0, SUBJECT).replace(/[\ud800-\udbff]$/, '').trim();
}

/** The headers that put an answer under its command. The oldest ids go when there are too many. */
export function answerThread(m: Message): { inReplyTo?: string; references?: string } {
  const id = m.messageId;
  if (!id || !ID.test(id) || id.length > IDS_BYTES) return {};
  const ids = [...m.references.filter((r) => ID.test(r) && r !== id), id];
  // The ids are ASCII, so a character is a byte.
  while (ids.join(' ').length > IDS_BYTES) ids.shift();
  return { inReplyTo: id, references: ids.join(' ') };
}
