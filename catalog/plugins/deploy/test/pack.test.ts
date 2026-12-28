import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { appFiles, appPage, iconNames, manifest, siteFiles, sources } from '../src/pack';

let root: string;
const write = (p: string, text = 'x') => { const abs = path.join(root, p); fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, text); };
const app = (more = '') => write('Apps/A/app.md', `---\nhelenite-app: 1\nid: a\nname: A <b>\nviews:\n  - { id: side, title: S, entry: side.js, placement: [right] }\n  - { id: main, title: A, style: view.css }\n${more}---\n`);
const m = () => manifest(root, sources(root)[0]!, '.helenite');
const names = () => [...appFiles(root, m()).keys()];

beforeEach(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-')));
  app();
  write('Apps/A/view.js', 'icon("shopping-cart")');
  write('Apps/A/view.css');
});

describe('page files', () => {
  it('leaves out notes, sources, dot files, config folders and links', () => {
    for (const p of ['Notes.md', 'data.csv', 'src/a.js', 'node_modules/x/a.js', 'package.json', 'vite.config.js', '.env', '.helenite/a.json', 'lib/.hidden.js', 'jobs/j.js', 'a.test.js', 'icon.png', 'lib/b.mjs']) write(`Apps/A/${p}`);
    write('outside.json');
    fs.symlinkSync(path.join(root, 'outside.json'), path.join(root, 'Apps/A/link.json'));
    expect(names()).toEqual(['icon.png', 'lib/b.mjs', 'view.css', 'view.js']);
  });

  it('takes code from the build when there is one', () => {
    write('Apps/A/build/view.js', 'built');
    write('Apps/A/icon.svg');
    expect(names()).toEqual(['icon.svg', 'view.js']);
    expect(appFiles(root, m()).get('view.js')!.toString()).toBe('built');
  });

  it.each(['server.pem', 'lib/x.key', 'bank.creds.json', 'credentials.json', 'service-account-1.json', 'build/secrets.json'])('refuses %s', (p) => {
    if (p.startsWith('build')) write('Apps/A/build/view.js');
    write(`Apps/A/${p}`);
    expect(names).toThrow('looks like a secret');
  });

  it('refuses a name the page uses, and an app that is not built', () => {
    write('Apps/A/web.js');
    expect(names).toThrow('Rename it');
    fs.rmSync(path.join(root, 'Apps/A/web.js'));
    fs.rmSync(path.join(root, 'Apps/A/view.js'));
    expect(names).toThrow('Build it first');
  });

  it('writes a page that shows the app’s name as text', () => {
    const files = appFiles(root, m());
    const page = appPage(m(), files, { app: 'a-1', title: '</script><b>', entry: 'view.js', icons: {}, database: 'd', firebase: {} }, { script: '', styles: '' });
    const html = page.get('index.html')!.toString();
    expect(html).not.toContain('</script><b>');
    expect(html).toContain('href="/view.css"');
    expect(iconNames(files)).toContain('shopping-cart');
  });
});

describe('what cannot run on the web', () => {
  it.each([['net: ["example.com"]', 'fetches from the network'], ['secrets: [key]', 'uses secrets'], ['jobs:\n  - { id: j, every: 1h, run: jobs/j.js }', 'runs jobs'], ['agent: true', 'calls an agent'], ['backend: { }', 'has a backend'], ['connectors: [gmail]', 'uses connectors']])('refuses %s', (line, why) => {
    app(`${line}\n`);
    expect(m).toThrow(why);
  });
  it('takes the view that opens in a tab', () => expect(m().entry).toBe('view.js'));
});

it('refuses a site whose pages are older than its build', () => {
  write('Apps/A/content/docs.json', '{}');
  write('Apps/A/web/index.html');
  write('Apps/A/web/view.js', 'old');
  write('Apps/A/build/view.js', 'old');
  expect([...siteFiles(root, m()).keys()]).toEqual(['index.html', 'view.js']);
  write('Apps/A/build/view.js', 'new');
  expect(() => siteFiles(root, m())).toThrow('build:web');
});
