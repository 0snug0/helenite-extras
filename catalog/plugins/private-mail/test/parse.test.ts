import { describe, expect, it } from 'vitest';
import { htmlToText, parseMail } from '../src/sync/parse';
import { eml } from './helpers';

describe('parseMail', () => {
  it('reads the fields', async () => {
    const mail = await parseMail(
      eml([
        'From: =?utf-8?q?Ren=C3=A9_=3Cboss=40bank.example=3E?= <rene@example.com>',
        'To: Team: a@helenite.app, B <b@helenite.app>;',
        'Cc: c@example.com',
        'Subject: =?utf-8?q?D=C3=AEner?=',
        'Date: Fri, 1 Jan 2027 10:04:00 +0000',
        'Message-ID: <3@example.com>',
        'In-Reply-To: <2@example.com>',
        'References: <1@example.com>\r\n <2@example.com>',
        'List-Unsubscribe: <https://example.com/u>',
      ]),
    );
    expect(mail).toEqual({
      messageId: '<3@example.com>',
      inReplyTo: '<2@example.com>',
      references: ['<1@example.com>', '<2@example.com>'],
      autoSubmitted: [],
      from: [{ name: 'René <boss@bank.example>', address: 'rene@example.com' }],
      to: [{ name: '', address: 'a@helenite.app' }, { name: 'B', address: 'b@helenite.app' }],
      cc: [{ name: '', address: 'c@example.com' }],
      date: Date.UTC(2027, 0, 1, 10, 4),
      subject: 'Dîner',
      text: 'Hello',
      list: true,
      unreadable: false,
    });
  });

  it('keeps every Auto-Submitted header, and an empty one apart from none', async () => {
    const of = async (...h: string[]) => (await parseMail(eml(['Subject: x', ...h]))).autoSubmitted;
    expect(await of()).toEqual([]);
    expect(await of('Auto-Submitted:')).toEqual(['']);
    expect(await of('Auto-Submitted: no', 'auto-submitted: auto-replied; x=y')).toEqual(['no', 'auto-replied; x=y']);
  });

  it('gives every sender, also of a second From header', async () => {
    const mail = await parseMail(eml(['From: a@example.com, b@example.com', 'From: c@example.com']));
    expect(mail.from.map((p) => p.address)).toEqual(['a@example.com', 'b@example.com', 'c@example.com']);
  });

  it('takes the text from the HTML when there is no other, and no date from nonsense', async () => {
    const mail = await parseMail(eml(['Subject: x', 'Date: soon', 'Content-Type: text/html; charset=utf-8'], '<style>p{}</style><p>Fish &amp; chips</p><p>Now</p>'));
    expect(mail.text).toBe('Fish & chips\nNow');
    expect(mail.date).toBeNull();
  });

  it('reads hostile HTML quickly', () => {
    const start = performance.now();
    for (const s of ['<', '<!--', '<style>', '<br', '&#', ' \n']) htmlToText(s.repeat(200_000));
    expect(performance.now() - start).toBeLessThan(3000);
  });
});
