// The fields of a message to other people: who it goes to, its subject, its thread, and the text of a forward. Pure.
import { addressParser, type Address } from 'postal-mime';
import type { Message, Person } from '../store/types';

const ADDRESS = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]+$/;

const flat = (list: Address[]): { name: string; address: string }[] =>
  list.flatMap((a) => (a.group ? flat(a.group) : [{ name: a.name ?? '', address: a.address ?? '' }]));

/** What is typed in To, as plain addresses. `wrong`: the first part that is not one. */
export function recipients(line: string): { addresses: string[]; wrong: string | null } {
  // A comma separates addresses in a mail header; people also type a semicolon.
  const people = flat(addressParser(line.replace(/;/g, ',')));
  const bad = people.find((p) => !ADDRESS.test(p.address));
  return { addresses: [...new Set(people.map((p) => p.address))], wrong: bad ? bad.address || bad.name : null };
}

const person = (p: Person) => (p.name && p.name !== p.address ? `${p.name} <${p.address}>` : p.address);

/** A subject with "Re:" or "Fwd:" before it, unless it has one. */
export function subjectWith(prefix: 'Re' | 'Fwd', subject: string): string {
  const has = prefix === 'Re' ? /^re\s*:/i : /^fwd?\s*:/i;
  const one = subject.replace(/\s+/g, ' ').trim();
  return has.test(one) ? one : `${prefix}: ${one}`.trim();
}

/** The message under the text of a forward. */
export function forwarded(m: Message): string {
  const head = [
    `From: ${m.from.map(person).join(', ') || m.envelopeFrom}`,
    `Date: ${new Date(m.date ?? m.at).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' })}`,
    `Subject: ${m.subject}`,
    ...(m.to.length ? [`To: ${m.to.map(person).join(', ')}`] : []),
  ];
  return `\n\n---------- Forwarded message ----------\n${head.join('\n')}\n\n${m.text}`;
}

const ID = /^<[^<>\s]+>$/;
/** A long thread names its first message and its last ones, so the header stays within what mail servers take. */
const MOST_IDS = 20;

/** The headers that put an answer in its thread. Empty when the message has no usable Message-ID. */
export function threadOf(m: Message): { inReplyTo?: string; references?: string } {
  if (!m.messageId || !ID.test(m.messageId)) return {};
  const ids = [...new Set([...m.references.filter((r) => ID.test(r)), m.messageId])];
  const kept = ids.length > MOST_IDS ? [ids[0]!, ...ids.slice(1 - MOST_IDS)] : ids;
  return { inReplyTo: m.messageId, references: kept.join(' ') };
}

/** The From address for Resend, or why it cannot be used. */
export function fromAddress(saved: string): { from: string } | { problem: string } {
  const [one, more] = flat(addressParser(saved));
  if (!one || more || !ADDRESS.test(one.address)) return { problem: 'Add the address you send from: one on your own domain that Resend has verified.' };
  if (/@(?:.+\.)?helenite\.app$/i.test(one.address)) return { problem: 'Mail from a helenite.app address is refused by those who get it. Use an address on your own domain.' };
  return { from: saved.trim() };
}
