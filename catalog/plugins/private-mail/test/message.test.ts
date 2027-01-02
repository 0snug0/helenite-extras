// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { fileName, freeName, sizeOf } from '../src/ui/message/files';
import { readContent } from '../src/ui/message/content';
import { frameDocument, SANDBOX } from '../src/ui/message/frame';
import { eml } from './helpers';
import { SAMPLES, toMail } from './seed-plugin/src/mails';

const theme = { dark: true, text: 'white', background: 'black', link: 'blue', font: 'Inter', size: '15px' };
const make = (html: string, more = {}) => frameDocument({ html, pictures: false, inline: new Map(), theme, ...more });
const parse = (srcdoc: string) => new DOMParser().parseFromString(srcdoc, 'text/html');

describe('the frame of a message', () => {
  it('has no scripts and no origin of its own', () => {
    expect(SANDBOX.split(' ').sort()).toEqual(['allow-popups', 'allow-popups-to-escape-sandbox']);
  });

  it('takes out everything that runs, loads or navigates', () => {
    const { srcdoc, remote } = make(SAMPLES.find((s) => s.id === 'hostile')!.html!);
    const doc = parse(srcdoc);
    expect(remote).toBe(true);
    expect(doc.querySelectorAll('script, base, link, iframe, object, video, [http-equiv=refresh]')).toHaveLength(0);
    expect([...doc.querySelectorAll('*')].flatMap((e) => [...e.attributes]).filter((a) => /^on|^action$|^ping$/.test(a.name))).toEqual([]);
    const links = [...doc.querySelectorAll('a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['http://127.0.0.1:47123/opens-outside', null, null]);
    expect(links[0]!.target).toBe('_blank');
  });

  it('puts its policy before the message, and lets pictures in only when asked', () => {
    const policy = (pictures: boolean) => {
      const head = parse(make('<head><meta http-equiv="Content-Security-Policy" content="img-src *"></head><img src="https://x.example/a.png">', { pictures }).srcdoc).head;
      const metas = head.querySelectorAll<HTMLMetaElement>('[http-equiv]');
      expect(metas).toHaveLength(1);
      expect(head.children[1]).toBe(metas[0]);
      return metas[0]!.content;
    };
    expect(policy(false)).toContain("default-src 'none'; style-src 'unsafe-inline'; img-src data:;");
    expect(policy(true)).toContain('img-src data: https: http:;');
  });

  it('finds pictures on the internet wherever they hide', () => {
    for (const html of ['<img src="//x.example/a">', '<img srcset="a.png 1x, https://x.example/b 2x">', '<table background="http://x.example/a"></table>', '<p style="background:url( \'https://x.example/a\')">', '<style>p{background:url(https://x.example/a)}</style>'])
      expect(make(html).remote, html).toBe(true);
    for (const html of ['<a href="https://x.example">x</a>', '<img src="data:image/png;base64,AA">', '<img src="cid:a">', 'https://x.example']) expect(make(html).remote, html).toBe(false);
    expect(make('<img src="//x.example/a">').srcdoc).toContain('src="https://x.example/a"');
  });

  it('uses the theme, or white paper when the mail sets its own colours', () => {
    expect(make('<p>Hi</p>').srcdoc).toContain('background: black');
    expect(make('<p style="color:#333">Hi</p>').srcdoc).toContain('background: Canvas');
    expect(make('<p>Hi</p>', { theme: { ...theme, font: 'x;}</style><script>' } }).srcdoc).not.toContain('<script>');
  });
});

describe('what a message holds', () => {
  it('shows a picture inside the message, and lists the rest as files', async () => {
    const part = (head: string[], body: string) => ['--b', ...head, '', body];
    const raw = eml(['From: a@b.example', 'MIME-Version: 1.0', 'Content-Type: multipart/related; boundary="b"'], [
      ...part(['Content-Type: text/html'], '<img src="cid:pic%401"><img src="cid:gone">'),
      ...part(['Content-Type: image/png', 'Content-ID: <pic@1>', 'Content-Transfer-Encoding: base64'], 'AAEC'),
      ...part(['Content-Type: text/html; name="x.html"', 'Content-ID: <page>', 'Content-Disposition: attachment; filename="x.html"'], '<b>x</b>'),
      '--b--',
    ].join('\r\n'));
    const content = await readContent(raw, false);
    expect([...content.inline]).toEqual([['pic@1', 'data:image/png;base64,AAEC']]);
    expect(content.files.map((f) => f.name)).toEqual(['attachment', 'x.html']);
    const made = make(content.html, { inline: content.inline });
    expect([...made.used]).toEqual(['pic@1']);
    expect(made.srcdoc).toContain('src="data:image/png;base64,AAEC"');
  });

  it('offers the whole message when it cannot be read', async () => {
    const { raw } = toMail(SAMPLES[0]!);
    expect((await readContent(raw, true)).files).toMatchObject([{ name: 'message.eml', content: raw }]);
  });
});

describe('saving a file', () => {
  it('makes a file name of whatever the sender wrote', () => {
    expect(fileName('../../.zshrc')).toBe('zshrc');
    expect(fileName('..\\..\\a:b?.txt')).toBe('a b.txt');
    expect(fileName('invoice\u202Efdp.exe')).toBe('invoice fdp.exe');
    expect(fileName(' .. ')).toBe('attachment');
    expect(fileName(`${'x'.repeat(300)}.pdf`)).toBe(`${'x'.repeat(80)}.pdf`);
    expect(freeName('a.txt', (n) => ['a.txt', 'a 2.txt'].includes(n))).toBe('a 3.txt');
    expect([sizeOf(12), sizeOf(2048), sizeOf(3_400_000)]).toEqual(['12 B', '2 KB', '3.4 MB']);
  });
});
