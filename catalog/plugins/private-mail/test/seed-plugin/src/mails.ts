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

export const PROBE = 'http://127.0.0.1:47123';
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
    id: 'command-reply', day: 0, time: '08:40', to: 'lugo@helenite.app', from: `You <${YOU}>`, subject: 'Re: ticket: fix the login page',
    headers: ['In-Reply-To: <answer@helenite.app>', 'References: <command@sample.example> <answer@helenite.app>'],
    text: 'Which file is that button in?\n\nOn Fri, 1 Jan 2027 at 18:21, Helenite <lugo@helenite.app> wrote:\n> Created DEMO-12.',
  },
  {
    id: 'ask-unsent', day: 0, time: '08:20', to: 'lugo@helenite.app', from: `You <${YOU}>`, subject: 'What is left to do before the garden meeting, and who said they would bring the plans for the bicycle shed?', text: 'I need it for tonight.',
  },
  { id: 'ask-running', day: 0, time: '10:30', to: 'lugo@helenite.app', from: `You <${YOU}>`, subject: 'Sum up my notes of this week', text: 'Five lines at most.' },
  { id: 'ask-stopped', day: 1, time: '19:02', to: 'lugo@helenite.app', from: `You <${YOU}>`, subject: 'When does the library close?', text: 'The one on Main Street.' },
  {
    id: 'long', day: 1, time: '12:05', to: 'lugo@helenite.app', from: '"Bartholomew Featherstonehaugh-Wellington of the Residents Association" <a.very.long.mailbox.name.indeed@residents-association.example>',
    subject: 'Minutes, actions and a great many other things from the meeting about the shared garden, the bicycle shed and the front door',
    text: `${'We talked about the shared garden, the bicycle shed and the front door. '.repeat(40)}\n\nhttps://residents-association.example/${'minutes-'.repeat(30)}`,
  },
  {
    // Everything here must fail. `PROBE` is a port to listen on: it gets a request only after a click on the pictures button.
    id: 'hostile', day: 1, time: '05:10', to: 'lugo@helenite.app', from: '<img src=x onerror=alert(1)> <hostile@bad.example>', subject: '<script>top.hacked="subject"</script> A hostile message',
    text: 'The HTML of this message tries to run and load things.',
    html: [
      `<meta http-equiv="refresh" content="1;url=${PROBE}/refresh"><base href="${PROBE}/"><link rel="stylesheet" href="${PROBE}/link.css">`,
      `<style>@import "${PROBE}/import.css"; .b { background: url(${PROBE}/css.png) }</style>`,
      '<script>top.hacked="script";parent.document.title="hacked"</script>',
      '<h2>A hostile message</h2><p onclick="top.hacked=\'click\'">Click this line: nothing happens.</p>',
      `<img alt="A remote picture" width="40" height="40" src="${PROBE}/picture.png" onerror="top.hacked='onerror'" onload="top.hacked='onload'">`,
      `<div class="b" style="background-image:url('${PROBE}/style.png')">A box with a remote background</div>`,
      `<svg onload="top.hacked='svg'" width="10" height="10"><image href="${PROBE}/svg.png" /></svg>`,
      `<iframe src="${PROBE}/frame.html"></iframe><object data="${PROBE}/object"></object><video autoplay src="${PROBE}/video.mp4" poster="${PROBE}/poster.png"></video>`,
      `<form action="${PROBE}/form"><button>Send a form</button></form>`,
      `<p><a target="_self" href="${PROBE}/opens-outside">A link that opens in your browser</a> <a href="javascript:top.hacked='link'">A script link</a> <a href="file:///etc/hosts">A file link</a></p>`,
    ].join('\n'),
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
