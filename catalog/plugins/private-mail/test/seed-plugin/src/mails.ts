// The mail the design draws ("Designs/Private Mail.md"), as raw messages.
import type { Waiting } from '../../../src/store/types';

export interface Sample {
  id: string;
  /** Days ago, and the time of that day. */
  day: number;
  time: string;
  to: string;
  from: string;
  subject: string;
  text: string;
  html?: string;
  headers?: string[];
  spam?: true;
  attachment?: { name: string; type: string; text: string };
}

export const YOU = 'you@gmail.com';
const LIST = (name: string) => [`List-Id: <${name}.example>`, `List-Unsubscribe: <https://${name}.example/unsubscribe>`];

export const SAMPLES: Sample[] = [
  {
    id: 'library', day: 2, time: '11:20', to: 'lugo@helenite.app', from: 'City Library <holds@library.example>', subject: 'A hold is ready until Friday',
    text: 'The Left Hand of Darkness is ready for you at the Main Street desk.\n\nPick it up before Friday 18:00.',
  },
  {
    id: 'bandcamp', day: 0, time: '09:12', to: 'shop.lugo@helenite.app', from: 'Bandcamp <noreply@bandcamp.example>', subject: 'Your receipt',
    text: 'Thank you for your purchase.\n\nField Recordings, Vol. 2: $9.00',
    html: '<table width="100%"><tr><td><img src="https://bandcamp.example/track.gif" width="1" height="1"><h2>Thank you for your purchase</h2><p>Field Recordings, Vol. 2: <b>$9.00</b></p><p><a href="https://bandcamp.example/downloads">Download</a></p></td></tr></table>',
    attachment: { name: 'receipt.txt', type: 'text/plain', text: 'Receipt 1042: $9.00' },
  },
  {
    id: 'bike', day: 0, time: '07:30', to: 'shop.lugo@helenite.app', from: 'Bike shop <orders@bikes.example>', subject: 'Order shipped',
    text: 'Your inner tubes are on their way.\n\nTracking number: 3SABC0123456789.',
  },
  {
    id: 'maya', day: 0, time: '10:04', to: 'lugo@helenite.app', from: 'Maya <maya@example.com>', subject: 'Dinner on Saturday?',
    text: 'Dinner on Saturday? Know a good place near you?\n\nMaya',
  },
  {
    id: 'weekly-build', day: 0, time: '08:00', to: 'news.lugo@helenite.app', from: 'The Weekly Build <hello@weeklybuild.example>', subject: 'Plugin APIs that last',
    text: 'This week: how to design a plugin API you will not regret, and a look at small build tools.', headers: LIST('weeklybuild'),
  },
  {
    id: 'synth-digest', day: 0, time: '07:45', to: 'news.lugo@helenite.app', from: 'Synth Digest <post@synthdigest.example>', subject: 'A small sampler, reviewed',
    text: 'We spent a month with a sampler that fits in a coat pocket.', headers: LIST('synthdigest'),
  },
  {
    id: 'city-weekly', day: 0, time: '07:10', to: 'news.lugo@helenite.app', from: 'City Weekly <news@cityweekly.example>', subject: 'What is on this weekend', text: 'Markets, music and a street fair.', headers: LIST('cityweekly'),
  },
  {
    id: 'garden-notes', day: 0, time: '06:40', to: 'news.lugo@helenite.app', from: 'Garden Notes <notes@garden.example>', subject: 'January jobs', text: 'Prune the apple trees and order seeds.', headers: LIST('garden'),
  },
  {
    id: 'deal-letter', day: 0, time: '06:15', to: 'news.lugo@helenite.app', from: 'Deal Letter <deals@dealletter.example>', subject: '40 deals for the new year', text: 'Everything must go.', headers: LIST('dealletter'),
  },
  {
    id: 'command', day: 1, time: '18:20', to: 'lugo@helenite.app', from: `You <${YOU}>`, subject: 'ticket: fix the login page', text: 'The button does nothing on a phone.',
  },
  {
    id: 'long', day: 1, time: '12:05', to: 'lugo@helenite.app', from: '"Bartholomew Featherstonehaugh-Wellington of the Residents Association" <a.very.long.mailbox.name.indeed@residents-association.example>',
    subject: 'Minutes, actions and a great many other things from the meeting about the shared garden, the bicycle shed and the front door',
    text: `${'We talked about the shared garden, the bicycle shed and the front door. '.repeat(40)}\n\nhttps://residents-association.example/${'minutes-'.repeat(30)}`,
  },
  {
    id: 'promo', day: 1, time: '03:33', to: 'shop.lugo@helenite.app', from: 'Mega Promo <win@promo.example>', subject: 'You have won', text: 'Click here to claim it.', spam: true,
  },
];

const domainOf = (from: string) => from.slice(from.lastIndexOf('@') + 1).replace('>', '');

/** A sample as helenite.app would hand it over, with its time counted from `now`. */
export function toMail(s: Sample, now = new Date()): { mail: Waiting; raw: Uint8Array } {
  const [hours, minutes] = s.time.split(':').map(Number);
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() - s.day, hours, minutes);
  const part = (type: string, body: string, more: string[] = []) => ['--sample', `Content-Type: ${type}; charset=utf-8`, ...more, '', body];
  const lines = [
    `From: ${s.from}`,
    `To: ${s.to}`,
    `Subject: ${s.subject}`,
    `Date: ${at.toUTCString()}`,
    `Message-ID: <${s.id}@sample.example>`,
    'MIME-Version: 1.0',
    ...(s.headers ?? []),
    `Content-Type: multipart/mixed; boundary="sample"`,
    '',
    '--sample',
    'Content-Type: multipart/alternative; boundary="inner"',
    '',
    ...part('text/plain', s.text).map((l) => (l === '--sample' ? '--inner' : l)),
    ...(s.html ? part('text/html', s.html).map((l) => (l === '--sample' ? '--inner' : l)) : []),
    '--inner--',
    ...(s.attachment ? part(s.attachment.type, s.attachment.text, [`Content-Disposition: attachment; filename="${s.attachment.name}"`]) : []),
    '--sample--',
    '',
  ];
  const raw = new TextEncoder().encode(lines.join('\r\n'));
  const domain = domainOf(s.from);
  return {
    raw,
    mail: {
      id: `sample-${s.id}`, to: s.to, from: `bounce@${domain}`, at: at.getTime(), size: raw.length,
      auth: { spf: 'pass', dmarc: 'pass', dkim: [{ result: 'pass', domain }] },
      ...(s.spam ? { spam: true as const } : {}),
    },
  };
}
