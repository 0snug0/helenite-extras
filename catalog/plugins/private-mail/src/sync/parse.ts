// A raw message as fields. It never fails: a message that cannot be read is still one the user must get.
import PostalMime, { addressParser, type Address } from 'postal-mime';
import type { Parsed, Person } from '../store/types';

const people = (list: Address[]): Person[] =>
  list.flatMap((a): Person[] => (a.group ? people(a.group) : [{ name: a.name ?? '', address: a.address ?? '' }]));

const ids = (value: string): string[] => value.match(/<[^<>\s]+>/g) ?? [];

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Rough text of an HTML message, for lists, search and the agent. Never shown as HTML. */
export function htmlToText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(/<(style|script|title)\b[\s\S]*?(?:<\/\1\s*>|$)/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/<(?:br|\/p|\/div|\/tr|\/li|\/h[1-6])\b[^<>]*>/gi, '\n')
    .replace(/<[^<>]*>/g, '')
    .replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{1,8}));/gi, (all, dec, hex, name) => {
      if (name) return ENTITIES[name.toLowerCase()] ?? all;
      const code = dec ? Number(dec) : parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function parseMail(raw: Uint8Array): Promise<Parsed> {
  try {
    const email = await PostalMime.parse(raw);
    const all = (key: string) => email.headers.filter((h) => h.key === key).map((h) => h.value.trim());
    // From the headers themselves: the parser gives only the first address of the first From.
    const persons = (key: string) => people(all(key).flatMap((v) => addressParser(v)));
    const date = email.date ? Date.parse(email.date) : NaN;
    return {
      messageId: all('message-id')[0] || null,
      inReplyTo: ids(all('in-reply-to').join(' '))[0] ?? null,
      references: ids(all('references').join(' ')),
      autoSubmitted: all('auto-submitted'),
      from: persons('from'),
      to: persons('to'),
      cc: persons('cc'),
      date: Number.isNaN(date) ? null : date,
      subject: email.subject?.trim() ?? '',
      text: email.text?.trim() || (email.html ? htmlToText(email.html) : ''),
      list: all('list-id').length > 0 || all('list-unsubscribe').length > 0,
      unreadable: false,
    };
  } catch (e) {
    console.warn('private-mail: a message could not be read, so only its raw form is kept', e);
    return {
      messageId: null, inReplyTo: null, references: [], autoSubmitted: [], from: [], to: [], cc: [], date: null,
      subject: '(unreadable message)', text: '', list: false, unreadable: true,
    };
  }
}
