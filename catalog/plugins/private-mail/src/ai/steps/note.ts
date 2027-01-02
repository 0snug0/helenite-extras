// A receipt as a note. Pure.
import type { Message } from '../../store/types';
import { oneLine, senderName, subjectOf } from '../../ui/words';
import { isoDay } from './kinds';

export const RECEIPTS = 'Mail/Receipts';

/** No folder in it: a "/" in the sender's name is part of the name. */
export const noteName = (m: Message): string => `${isoDay(m.at)} ${oneLine(senderName(m), 80).replace(/[\\/]/g, ' ')}.md`;

/**
 * The text stands in a code block longer than any fence in it, so nothing a sender writes is a link, a picture, HTML or a
 * query that a note runs. Templater reads even those, so its mark is broken up.
 */
export function noteText(m: Message): string {
  const fence = '`'.repeat(Math.max(3, ...[...`${m.text}${m.subject}${senderName(m)}`.matchAll(/`+/g)].map((t) => t[0].length + 1)));
  const from = m.from[0];
  const sender = oneLine(from ? (from.name ? `${from.name} <${from.address}>` : from.address) : senderName(m), 300);
  const subject = oneLine(subjectOf(m), 300);
  return [
    '---',
    `from: ${JSON.stringify(sender)}`,
    `subject: ${JSON.stringify(subject)}`,
    `date: ${isoDay(m.at)}`,
    `to: ${JSON.stringify(m.sentTo)}`,
    '---',
    '',
    `${fence}text`,
    // Properties do not show in every view of a note.
    `From: ${sender}`,
    `Subject: ${subject}`,
    '',
    m.text.replace(/\r\n?/g, '\n').trim(),
    fence,
    '',
  ].join('\n').replace(/<%/g, '< %');
}
