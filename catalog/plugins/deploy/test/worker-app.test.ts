// An app with its own Cloudflare Worker, against the stand-in for Wrangler.
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Online } from '../src/providers/types';
import { parseJsonc, readWorker } from '../src/providers/worker-config';
import { ACCOUNT, cloud, read, request as anyRequest, set, t, write } from './cloudflare-stage';

const VALUE = 'sam-s3cret-value';
const CONFIG = {
  name: 'media-sync',
  main: 'sync/worker/index.js',
  compatibility_date: '2026-12-01',
  workers_dev: true,
  preview_urls: false,
  build: { command: 'echo built >> built.txt && mkdir -p build/web && cp page.html build/web/index.html' },
  assets: { directory: 'build/web', binding: 'ASSETS', run_worker_first: true },
  d1_databases: [{ binding: 'DB', database_name: 'media-sync', migrations_dir: 'sync/worker/migrations' }],
  r2_buckets: [{ binding: 'BLOBS', bucket_name: 'media-sync' }],
};
const config = (more: object = {}) => write('Apps/Media/wrangler.jsonc', `{\n\t// Media's own\n\t${JSON.stringify({ ...CONFIG, ...more }).slice(1, -1)},\n}`);
const request = () => anyRequest({ source: t.deploys.sources().find((s) => s.kind === 'worker')!, people: null });
/** What was run, without Wrangler's own flags. */
const ran = () => (cloud().calls as string[]).filter((c) => c.startsWith('wrangler') && !c.includes('whoami')).map((c) => c.replace(/ --(config|location|format) \S+/g, '').slice('wrangler '.length));
const changes = () => ran().filter((c) => !/ list| info /.test(c));
const online = () => set((s) => Object.assign(s, { workers: { 'media-sync': { config: {}, files: {}, script: 'the old one' } }, secrets: { WEB_EMAIL: 'x', OLD_KEY: 'x' }, d1: { 'media-sync': { id: 'theirs', applied: ['0001_a.sql'] } }, r2: ['media-sync'] }));
const record = (): Online => t.deploys.state.all()[0]!;
const forget = () => set((s) => (s.calls = []));

beforeEach(() => {
  // No token anywhere: only Wrangler's own sign-in.
  t.tokens = null;
  config();
  write('Apps/Media/app.md', '---\nhelenite-app: 1\nid: media\nname: Media\nnet: ["example.com"]\nsecrets: [key]\n---\n');
  write('Apps/Media/page.html', '<p>one</p>');
  write('Apps/Media/sync/worker/index.js', 'export default {}');
  write('Apps/Media/sync/worker/migrations/0001_a.sql', '');
  write('Apps/Media/sync/worker/migrations/0002_b.sql', '');
  write('Apps/Media/package.json', JSON.stringify({ cloudflare: { bindings: { WEB_EMAIL: { description: 'Who may sign in' }, WEB_ID: {}, DB: { description: 'not a secret' } } } }));
});

it('tells one by its wrangler.jsonc, also over a Dockerfile, and without an app.md', () => {
  write('Apps/Media/Dockerfile', '');
  expect(request().source).toEqual({ kind: 'worker', folder: 'Apps/Media', id: 'media', name: 'Media' });
  fs.rmSync(path.join(t.root, 'Apps/Media/app.md'));
  expect(request().source).toMatchObject({ id: 'Media', name: 'Media' });
});

describe('taking over what is online', () => {
  beforeEach(online);

  it('checks without running or changing anything', async () => {
    const c = await t.deploys.check(request());
    expect(c).toMatchObject({ takesOver: 'media-sync', creates: [], costs: [], first: [], project: 'Rivera', found: ['Worker media-sync, with its 2 secrets', 'Database media-sync (D1)', 'File storage media-sync (R2)'], runs: [{ command: CONFIG.build.command, folder: 'Apps/Media' }], files: [], notes: [] });
    expect(c.facts).toEqual(['Database changes from sync/worker/migrations that media-sync does not have yet.']);
    expect(changes()).toEqual([]);
    expect(read('Apps/Media/built.txt')).toBeNull();
  });

  it('makes nothing, keeps the secrets, and writes the record Media reads', async () => {
    await t.deploys.put(request());
    expect(changes()).toEqual(['d1 migrations apply media-sync --remote', 'deploy']);
    const s = cloud();
    expect(Object.keys(s.secrets)).toEqual(['WEB_EMAIL', 'OLD_KEY']);
    expect(s.d1['media-sync']).toEqual({ id: 'theirs', applied: ['0001_a.sql', '0002_b.sql'] });
    const dir = path.join(t.root, 'Apps/Media');
    expect(s.workers['media-sync']).toMatchObject({ script: 'export default {}', files: { 'index.html': '<p>one</p>' }, config: { account_id: ACCOUNT, main: path.join(dir, CONFIG.main), d1_databases: [{ database_id: 'theirs' }] } });
    expect(s.workers['media-sync'].config.build).toBeUndefined();
    const saved = JSON.parse(read('.helenite/deploy.json')!);
    expect(saved).toMatchObject({ version: 1, online: [{ id: 'media-sync', provider: 'cloudflare', source: { kind: 'worker', folder: 'Apps/Media', id: 'media', name: 'Media' }, project: ACCOUNT, people: null, url: 'https://media-sync.rivera.workers.dev', made: { worker: 'found', 'd1:media-sync': 'found', 'r2:media-sync': 'found' } }] });
    expect(saved.online[0].at).toBeTypeOf('number');
    // No id of a database is kept, here or in the app.
    expect(JSON.stringify(saved) + read('Apps/Media/wrangler.jsonc')).not.toContain('theirs');
  });

  it('is up to date after its build, and changed when the page, the Worker or a setting is', async () => {
    const o = await t.deploys.put(request());
    expect(t.deploys.status(o)).toBe('online');
    for (const p of ['build/web/index.html', 'sync/worker/index.js']) {
      write(`Apps/Media/${p}`, 'export default { new: 1 }');
      expect(t.deploys.status(o)).toBe('changed');
      await t.deploys.update(o);
      if (p.startsWith('sync')) expect(t.deploys.status(o)).toBe('online');
    }
    config({ vars: { A: '1' } });
    expect(t.deploys.status(o)).toBe('changed');
  });

  it('makes nothing on a second update', async () => {
    const o = await t.deploys.put(request());
    forget();
    await t.deploys.update(o);
    expect(changes()).toEqual(['d1 migrations apply media-sync --remote', 'deploy']);
  });

  it('leaves the Worker alone when it is removed before the take-over finished', async () => {
    config({ build: { command: 'echo the reason >&2; exit 3' } });
    await expect(t.deploys.put(request())).rejects.toThrow('the reason');
    expect(changes()).toEqual([]);
    expect(record()).toMatchObject({ made: { worker: 'found' }, url: '' });
    expect(record().at).toBeUndefined();
    set((s) => (s.email = null)); // Also signed out.
    await t.deploys.remove(record());
    expect(cloud().workers['media-sync'].script).toBe('the old one');
    expect(t.deploys.state.all()).toEqual([]);
  });

  it('leaves it alone too when the upload was what failed', async () => {
    set((s) => (s.failOn = 'deploy'));
    await expect(t.deploys.put(request())).rejects.toThrow('[code: 10000]');
    await t.deploys.remove(record());
    expect(changes().filter((c) => c.startsWith('delete'))).toEqual([]);
  });

  it('removes the Worker once it was taken over, and never its data', async () => {
    const o = await t.deploys.put(request());
    expect(t.deploys.provider('cloudflare', 'worker').leaves(o)).toEqual(['the database media-sync', 'the file storage media-sync']);
    forget();
    await t.deploys.remove(o);
    expect(changes()).toEqual(['delete media-sync']);
    expect(cloud()).toMatchObject({ workers: {}, r2: ['media-sync'], d1: { 'media-sync': { id: 'theirs' } } });
  });
});

describe('a first time in an empty account', () => {
  it('makes all three, and only once', async () => {
    const c = await t.deploys.check(request());
    expect(c).toMatchObject({ found: [], creates: ['Worker media-sync', 'Database media-sync (D1)', 'File storage media-sync (R2)'] });
    expect(c.takesOver).toBeUndefined();
    expect(c.costs[0]).toContain('costs money');
    const o = await t.deploys.put(request());
    expect(changes()).toEqual(['d1 create media-sync', 'r2 bucket create media-sync', 'd1 migrations apply media-sync --remote', 'deploy']);
    expect(o.made).toEqual({ worker: 'made', 'd1:media-sync': 'made', 'r2:media-sync': 'made' });
    forget();
    await t.deploys.update(o);
    expect(changes()).toEqual(['d1 migrations apply media-sync --remote', 'deploy']);
  });

  it('goes on after a failed upload with what was made, and does not claim a Worker that is not there', async () => {
    set((s) => (s.failOn = 'deploy'));
    await expect(t.deploys.put(request())).rejects.toThrow('Something went wrong');
    expect(record().made).toEqual({ 'd1:media-sync': 'made', 'r2:media-sync': 'made' });
    set((s) => (s.failOn = ''));
    await t.deploys.update(record());
    expect(changes().filter((c) => c.includes('create'))).toHaveLength(2);
    expect(record().made.worker).toBe('made');
  });

  it('says to turn on file storage, before anything is run or made', async () => {
    set((s) => (s.r2Off = true));
    expect((await t.deploys.check(request())).first).toEqual([{ text: expect.stringContaining('Turn it on once'), url: `https://dash.cloudflare.com/${ACCOUNT}/r2/overview` }]);
    await expect(t.deploys.put(request())).rejects.toThrow('Turn it on once');
    expect(changes()).toEqual([]);
    expect(read('Apps/Media/built.txt')).toBeNull();
  });

  it('finds a bucket that is not on the first page of the list', async () => {
    set((s) => (s.r2 = [...Array.from({ length: 20 }, (_, i) => `a-${i}`), 'media-sync']));
    expect((await t.deploys.check(request())).found).toEqual(['File storage media-sync (R2)']);
  });
});

describe('what is refused before anything is run or made', () => {
  it.each<[string, object, string]>([
    ['routes', { routes: ['example.com/*'] }, 'choose Add your own domain in its menu'],
    ['a route', { route: 'example.com/*' }, 'does not use routes'],
    ['a setting inside another', { d1_databases: [{ ...CONFIG.d1_databases[0], remote: true }] }, 'd1_databases[0].remote'],
    ['an unknown environment', { env: {} }, 'setting env'],
    ['no address', { workers_dev: false }, 'no address'],
    ['a main outside', { main: '../../Private/Diary.md' }, 'leads out'],
    ['page files outside', { assets: { directory: '/etc' } }, 'leads out'],
    ['the whole app as pages', { assets: { directory: '.' } }, 'public'],
    ['migrations outside', { d1_databases: [{ ...CONFIG.d1_databases[0], migrations_dir: '../x' }] }, 'leads out'],
    ['a build outside', { build: { command: 'true', cwd: '..' } }, 'leads out'],
    ['a name that is an option', { name: '--force' }, 'not a name'],
    ['a database without a name', { d1_databases: [{ binding: 'DB', database_id: 'x' }] }, 'is missing'],
    ['an id of another database', { d1_databases: [{ ...CONFIG.d1_databases[0], database_id: 'other' }] }, 'not its id'],
  ])('%s', async (_name, more, why) => {
    online();
    config(more);
    await expect(t.deploys.check(request())).rejects.toThrow(why);
    await expect(t.deploys.put(request())).rejects.toThrow(why);
    expect(changes()).toEqual([]);
    expect(read('Apps/Media/built.txt')).toBeNull();
  });

  it('a link that leads out, also one that leads nowhere yet', () => {
    const at = path.join(t.root, 'Apps/Media/build');
    for (const to of ['../../Private', '../../not-yet']) {
      fs.symlinkSync(to, at);
      expect(() => readWorker(path.join(t.root, 'Apps/Media'))).toThrow(/leads (out|nowhere)/);
      fs.rmSync(at);
    }
  });

  it('page files that look like a secret or are links', async () => {
    write('Apps/Media/build/web/.env', 'KEY=1');
    await expect(t.deploys.check(request())).rejects.toThrow('looks like a secret');
    fs.rmSync(path.join(t.root, 'Apps/Media/build/web/.env'));
    fs.symlinkSync('/etc/hosts', path.join(t.root, 'Apps/Media/build/web/hosts'));
    await expect(t.deploys.check(request())).rejects.toThrow('is a link');
  });

  it('the same app twice', async () => {
    await t.deploys.put(request());
    await expect(t.deploys.check(request())).rejects.toThrow('Media is in the list already. Update it there.');
    await expect(t.deploys.put(request())).rejects.toThrow('in the list already');
  });

  it('a changed name of the Worker, the database or the file storage', async () => {
    const o = await t.deploys.put(request());
    forget();
    fs.rmSync(path.join(t.root, 'Apps/Media/built.txt'));
    for (const more of [{ name: 'media-two' }, { d1_databases: [{ ...CONFIG.d1_databases[0], database_name: 'media-two' }] }, { r2_buckets: [{ binding: 'BLOBS', bucket_name: 'media-two' }] }]) {
      config(more);
      await expect(t.deploys.update(o)).rejects.toThrow(/names the .* media-two, but media-sync is the one/);
    }
    expect(changes()).toEqual([]);
    expect(read('Apps/Media/built.txt')).toBeNull();
  });

  it('a database that is gone, in place of a new empty one', async () => {
    const o = await t.deploys.put(request());
    set((s) => (s.d1 = {}));
    forget();
    await expect(t.deploys.update(o)).rejects.toThrow('does not make an empty one');
    expect(changes()).toEqual([]);
  });

  it('an app that is no Worker any more', async () => {
    const o = await t.deploys.put(request());
    fs.rmSync(path.join(t.root, 'Apps/Media/wrangler.jsonc'));
    await expect(t.deploys.update(o)).rejects.toThrow('no wrangler.jsonc any more');
  });
});

describe('secrets', () => {
  let o: Online;
  beforeEach(async () => {
    online();
    o = await t.deploys.put(request());
  });

  it('lists those the app names and those on the Worker, without their values', async () => {
    expect(await t.deploys.secrets(o)).toEqual([
      { name: 'WEB_EMAIL', description: 'Who may sign in', set: true, named: true },
      { name: 'WEB_ID', description: '', set: false, named: true },
      { name: 'OLD_KEY', description: 'On the Worker, but not named in package.json.', set: true, named: false },
    ]);
  });

  it('sets and clears one, and the value is nowhere to be read', async () => {
    await t.deploys.setSecret(o, 'WEB_ID', VALUE);
    await t.deploys.setSecret(o, 'WEB_EMAIL', null);
    expect(cloud().secrets).toEqual({ OLD_KEY: 'x', WEB_ID: `kept, ${VALUE.length} long` });
    expect(JSON.stringify(cloud()) + read('.helenite/deploy.json')).not.toContain(VALUE);
    await expect(t.deploys.setSecret(o, 'WEB_ID', '')).rejects.toThrow('Type the value');
  });

  it('does not repeat a value Wrangler repeats when it fails', async () => {
    set((s) => (s.failSecret = true));
    const e = await t.deploys.setSecret(o, 'WEB_ID', VALUE).then(() => null, (x) => x);
    expect(e.message).toBe('Cloudflare did not take the new value of WEB_ID. [code: 10021] Try again in a minute.');
    expect(JSON.stringify([e, e.stdout, e.stack, e.cause, o]) + read('.helenite/deploy.json')).not.toContain(VALUE);
  });

  it('makes no empty Worker when it is gone', async () => {
    set((s) => (s.workers = {}));
    await expect(t.deploys.setSecret(o, 'WEB_ID', VALUE)).rejects.toThrow('not online');
    expect(cloud().workers).toEqual({});
  });
});

describe('the provider for this kind', () => {
  it('needs no token, and leaves the one for apps as it was', async () => {
    expect((await t.deploys.provider('cloudflare').state()).state).toBe('needs');
    expect(await t.deploys.provider('cloudflare', 'worker').state()).toEqual({ state: 'ready', account: 'Sam@x.example' });
    expect(t.deploys.provider('cloudflare', 'app')).toBe(t.deploys.provider('cloudflare'));
  });

  it('refuses an account Wrangler does not reach', async () => {
    const o = await t.deploys.put(request());
    set((s) => (s.accounts = [{ id: 'b'.repeat(32), name: 'Other' }]));
    await expect(t.deploys.update(o)).rejects.toThrow('does not reach');
  });
});

it('reads comments and commas as Wrangler does', () => {
  expect(parseJsonc('\uFEFF{ // a\n "u": "https://x/*y*/,}", /* , */ "l": [1, 2, ], }')).toEqual({ u: 'https://x/*y*/,}', l: [1, 2] });
});
