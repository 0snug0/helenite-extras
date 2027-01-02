// Whether a mail may run a command. A yes files tickets and starts an agent, so every doubt is a no. Pure.
import PostalMime from 'postal-mime';
import { isAutomatic } from '../bundles';
import type { MailSettings } from '../store/settings';
import type { Message } from '../store/types';

/** How far the Date of a mail may be from its arrival. A signed mail of yours can be sent again by anyone who has it. */
export const FRESH_MS = 48 * 3_600_000;

/** A Message-ID that an answer can name. */
export const ID = /^<[\x21-\x3b\x3d\x3f-\x7e]+>$/;

const domainOf = (address: string) => address.slice(address.lastIndexOf('@') + 1).toLowerCase();

/** Whether its From header is one single address on the user's list. It says nothing yet about who really sent it. */
export function isListed(m: Message, senders: readonly string[]): boolean {
  const [from, more] = m.from;
  return !!from && !more && senders.includes(from.address.toLowerCase());
}

/** Why this mail may not run a command, or null. `once` is the answer of `headersOnce`. */
export function refusal(m: Message, { aiOn, senders }: Pick<MailSettings, 'aiOn' | 'senders'>, once: boolean): string | null {
  if (!aiOn) return 'AI is off';
  if (!isListed(m, senders)) return 'its sender is not on the list';
  const domain = domainOf(m.from[0]!.address);
  // Anyone can sign with a domain of their own, so only a signature of the domain in From counts.
  const signed = m.auth.dkim.some((d) => d.result === 'pass' && d.domain?.toLowerCase() === domain);
  if (m.auth.dmarc !== 'pass' && !signed) return 'neither DMARC nor DKIM proves who sent it';
  if (isAutomatic(m)) return 'it was sent by a program';
  if (!once) return 'one of its headers is there twice';
  if (![...m.to, ...m.cc].some((p) => p.address.toLowerCase() === m.sentTo.toLowerCase())) return 'it is not addressed to the address it arrived at';
  if (m.date === null || Math.abs(m.at - m.date) > FRESH_MS) return 'its date is more than 48 hours from when it arrived';
  if (!m.messageId || !ID.test(m.messageId)) return 'it has no usable Message-ID';
  return null;
}

const ONCE = new Set(['from', 'to', 'cc', 'subject', 'date', 'message-id', 'in-reply-to', 'references', 'mime-version', 'content-type', 'content-transfer-encoding']);

/**
 * Whether each header that matters is there at most once. A signature covers one of each, the last. Somebody who sends a
 * signed mail again can put a second Date, Message-ID or Subject above it: the signature still passes, and the new one is read.
 */
export async function headersOnce(raw: Uint8Array): Promise<boolean> {
  const seen = new Set<string>();
  for (const { key } of (await PostalMime.parse(raw)).headers) {
    if (!ONCE.has(key)) continue;
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}
