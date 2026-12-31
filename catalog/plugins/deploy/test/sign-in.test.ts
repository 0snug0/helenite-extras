// One place for who can sign in: the people and the Google client, given to apps with their own Worker as secrets.
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseState } from '../src/nav';
import type { Online } from '../src/providers/types';
import { readWorker } from '../src/providers/worker-config';
import { openState } from '../src/state';
import { ACCOUNT, cloud, read, request as anyRequest, set, t, write } from './cloudflare-stage';

const ID = '4821-abc.apps.googleusercontent.com';
const SECRET = 'GOCSPX-very_secret-value';
const URL = 'https://media-sync.rivera.workers.dev';
const PATHS = { callback: '/web/auth/callback', private: '/web/changes' };
const ALL = 'SIGN_IN_GOOGLE_ID SIGN_IN_GOOGLE_SECRET SIGN_IN_PEOPLE';
const pack = (signIn: unknown = PATHS) => write('Apps/Media/package.json', JSON.stringify({ helenite: { signIn }, cloudflare: { bindings: { SIGN_IN_PEOPLE: {}, API_KEY: { description: 'A key' } } } }));
const worker = () => t.deploys.sources().find((s) => s.name === 'Media')!;
const request = (more: object = {}) => anyRequest({ source: worker(), people: null, ...more });
/** What changed something at Cloudflare, and when a stranger asked. */
const steps = () => (cloud().calls as string[]).filter((c) => /^(set |stranger|wrangler (deploy|delete|secret delete))/.test(c)).map((c) => c.replace(/^wrangler (\w+).*/, '$1'));
const forget = () => set((s) => (s.calls = []));
const secrets = () => cloud().secrets;
const central = () => t.deploys.signIn;
const isOnline = () => set((s) => Object.assign(s, { workers: { 'media-sync': { config: {}, files: {}, script: 'the old one' } }, secrets: { WEB_EMAIL: 'x' } }));
const fill = async () => {
  await central().add(['sam@x.example', 'ana@x.example']);
  await central().setClient(ID, SECRET);
};
const record = (): Online => t.deploys.state.all().find((o) => o.source.name === 'Media')!;

beforeEach(() => {
  write('Apps/Media/app.md', '---\nhelenite-app: 1\nid: media\nname: Media\n---\n');
  write('Apps/Media/w/index.js', 'export default {}');
  write('Apps/Media/wrangler.jsonc', JSON.stringify({ name: 'media-sync', main: 'w/index.js', compatibility_date: '2026-12-01' }));
  pack();
});

describe('what an app says of its sign-in', () => {
  const said = () => readWorker(path.join(t.root, 'Apps/Media')).signIn;
  it('is read from its package.json, and absent without it', () => {
    expect(said()).toEqual(PATHS);
    write('Apps/Media/package.json', '{}');
    expect(said()).toBeNull();
    write('Apps/Media/package.json', '{ broken');
    expect(said()).toBeNull();
    fs.rmSync(path.join(t.root, 'Apps/Media/package.json'));
    expect(said()).toBeNull();
  });

  it.each([true, {}, { ...PATHS, private: 'web' }, { ...PATHS, private: '//evil.example/x' }, { ...PATHS, private: '/\\evil.example' }, { ...PATHS, callback: 'https://evil.example/' }, { ...PATHS, callback: '/a?b' }, { callback: '/a' }])('is refused when it leads elsewhere or is not whole: %j', (bad) => {
    pack(bad);
    expect(said).toThrow(/helenite\.signIn\.(callback|private) has to be a path/);
  });

  it('is not taken for absent when it cannot be read', () => {
    write('Apps/Media/package.json', '{ "helenite": { "signIn": ');
    expect(said).toThrow('cannot be read');
  });
});

describe('the central settings', () => {
  it('keep people once, in lower case, and never lose the last one', async () => {
    await central().add(['sam@x.example']);
    await expect(central().add(['sam@x.example'])).rejects.toThrow('on the list already');
    await expect(central().drop('sam@x.example')).rejects.toThrow('has to stay');
    await central().add(['ana@x.example']);
    await central().drop('sam@x.example');
    expect(t.signIn.data.people).toEqual(['ana@x.example']);
  });

  it('are read again before each change, as another window can have changed them', async () => {
    await central().add(['sam@x.example']);
    t.signIn.data.people.push('leo@x.example');
    await central().add(['ana@x.example']);
    expect(t.signIn.data.people).toEqual(['sam@x.example', 'leo@x.example', 'ana@x.example']);
  });

  it('keep the secret in the keychain only, and an empty one keeps it', async () => {
    await expect(central().setClient(ID, '')).rejects.toThrow('Type the client secret');
    await expect(central().setClient('nonsense', SECRET)).rejects.toThrow('ends in');
    await central().setClient(ID, SECRET);
    const { saved } = t.signIn.data.google;
    await central().setClient(ID, '');
    expect(t.signIn.data.google).toEqual({ id: ID, saved });
    expect(JSON.stringify(t.signIn.data)).not.toContain(SECRET);
  });

  it('refuse a list that is more than a secret can hold, before anything is changed', async () => {
    await expect(central().add(Array.from({ length: 300 }, (_, i) => `someone-${i}@long.example`))).rejects.toThrow('more people');
    expect(t.signIn.data).toBeUndefined();
  });
});

describe('an update', () => {
  it('stops before any change when something of Sign-in is missing', async () => {
    isOnline();
    for (const [why, next] of [['No one is on the list', () => central().add(['sam@x.example'])], ['no Google client', () => central().setClient(ID, SECRET)], ['not on this computer', async () => {}]] as const) {
      if (why === 'not on this computer') t.signIn.secrets.clear();
      const had = record();
      expect(had ? (await central().lacks(had))?.message : (await t.deploys.check(request())).lacks?.message).toContain(why);
      await expect(had ? t.deploys.update(had) : t.deploys.put(request())).rejects.toThrow(why);
      await next();
    }
    expect(steps()).toEqual([]);
    expect(cloud().workers['media-sync'].script).toBe('the old one');
  });

  it('sets the secrets before the new code when the Worker is online', async () => {
    isOnline();
    await fill();
    const o = await t.deploys.put(request());
    expect(steps()).toEqual([`set ${ALL}`, 'deploy', 'stranger asks']);
    expect(secrets()).toEqual({ WEB_EMAIL: 'x', SIGN_IN_GOOGLE_ID: `kept, ${ID.length} long`, SIGN_IN_GOOGLE_SECRET: `kept, ${SECRET.length} long`, SIGN_IN_PEOPLE: 'sam@x.example,ana@x.example' });
    expect(o).toMatchObject({ people: null, signedIn: { client: ID, people: ['sam@x.example', 'ana@x.example'], ...PATHS } });
    expect(o.door).toBeUndefined();
    expect(t.deploys.status(o)).toBe('online');
  });

  it('sets them after the code when the Worker is new', async () => {
    await fill();
    await t.deploys.put(request());
    expect(steps()).toEqual(['deploy', `set ${ALL}`, 'stranger asks']);
  });

  it('leaves the old code online when the secrets are refused, and goes on with the next try', async () => {
    isOnline();
    await fill();
    set((s) => (s.failSecret = true));
    await expect(t.deploys.put(request())).rejects.toThrow('did not take the new sign-in settings. [code: 10021]');
    expect(steps()).toEqual([]);
    expect(record().signedIn).toBeUndefined();
    set((s) => (s.failSecret = false));
    await t.deploys.update(record());
    expect(record().signedIn).toBeDefined();
  });

  it('does not say an app takes part when its code did not go online', async () => {
    isOnline();
    await fill();
    set((s) => (s.failOn = 'deploy'));
    await expect(t.deploys.put(request())).rejects.toThrow('Something went wrong');
    expect(steps()).toEqual([`set ${ALL}`, 'deploy']); // The try that failed.
    expect(record().signedIn).toBeUndefined();
  });

  it('a new Worker whose secrets were refused stays closed, and the next try finishes it', async () => {
    await fill();
    set((s) => (s.failSecret = true));
    await expect(t.deploys.put(request())).rejects.toThrow('did not take');
    expect(steps()).toEqual(['deploy']);
    expect(secrets()).toEqual({});
    set((s) => (s.failSecret = false));
    await t.deploys.update(record());
    expect(steps()).toEqual(['deploy', `set ${ALL}`, 'deploy', 'stranger asks']);
  });

  it('deletes a new Worker that lets a stranger in', async () => {
    await fill();
    t.door = 200;
    await expect(t.deploys.put(request())).rejects.toThrow('open to strangers, so its Worker was deleted again');
    expect(cloud().workers).toEqual({});
    expect(record()).toMatchObject({ url: '', made: {} });
    expect(record().at).toBeUndefined();
  });

  it('never deletes one that was online, and says that it is open', async () => {
    isOnline();
    await fill();
    t.door = 200;
    const o = await t.deploys.put(request());
    expect(o.door).toEqual({ state: 'open', why: `${URL}/web/changes answered 200 without a sign-in, not 401 or 403.` });
    expect(cloud().workers['media-sync']).toBeDefined();
    t.door = 403;
    await central().checkDoor(o);
    expect(o.door).toBeUndefined();
    expect(JSON.parse(read('.helenite/deploy.json')!).online[0].door).toBeUndefined();
  });

  it.each<[number | string | (number | string)[], string | undefined]>([['no answer', 'unknown'], [404, 'odd'], [302, 'odd'], [500, 'odd'], [[200, 401], undefined], [['no answer', 404, 401], undefined]])('a stranger who gets %j', async (door, state) => {
    isOnline();
    await fill();
    t.door = door;
    expect((await t.deploys.put(request())).door?.state).toBe(state);
  });

  it('waits longer for a new address', async () => {
    await fill();
    t.door = [...Array(20).fill('no answer'), 401];
    expect((await t.deploys.put(request())).door).toBeUndefined();
  });

  it('is due when the app begins or stops taking part, and stopping takes it off Sign-in', async () => {
    write('Apps/Media/package.json', '{}');
    isOnline();
    await fill();
    const o = await t.deploys.put(request());
    expect(o.signedIn).toBeUndefined();
    expect(steps()).toEqual(['deploy']);
    expect(central().takesPart(o)).toBe(false);
    pack();
    expect(t.deploys.status(o)).toBe('changed');
    await t.deploys.update(o);
    expect(t.deploys.status(o)).toBe('online');
    write('Apps/Media/package.json', '{}');
    expect(t.deploys.status(o)).toBe('changed');
    expect(central().takesPart(o)).toBe(true);
    await t.deploys.update(o);
    expect([o.signedIn, o.who, o.people]).toEqual([undefined, undefined, null]);
  });
});

describe('a change', () => {
  let o: Online;
  beforeEach(async () => {
    isOnline();
    await fill();
    o = await t.deploys.put(request());
    forget();
  });

  it('of the people reaches the app at once, without the client', async () => {
    t.signIn.secrets.clear(); // Not needed for it.
    await central().drop('ana@x.example');
    expect(central().behind(o)).toBe(true);
    expect(await central().needsSecret()).toBe(false);
    await central().apply();
    expect(steps()).toEqual(['set SIGN_IN_PEOPLE', 'stranger asks']);
    expect(secrets().SIGN_IN_PEOPLE).toBe('sam@x.example');
    expect(central().behind(o)).toBe(false);
  });

  it('of the client sets all three together', async () => {
    await central().setClient(ID, `${SECRET}2`);
    await central().apply();
    expect(steps()).toEqual([`set ${ALL}`, 'stranger asks']);
  });

  it('that fails is said, does not stop the others, and Try again does only what is left', async () => {
    const chores = await t.deploys.put(anyRequest({ people: ['sam@x.example'], who: 'list' }));
    expect(chores.people).toEqual(['sam@x.example', 'ana@x.example']);
    forget();
    set((s) => (s.failSecret = 'media-sync'));
    await central().add(['leo@x.example']);
    await central().apply();
    expect(chores.people).toEqual(['sam@x.example', 'ana@x.example', 'leo@x.example']);
    expect(central().failed.get(o.id)).toContain('did not take');
    expect([central().behind(o), central().behind(chores)]).toEqual([true, false]);
    // Also seen after Helenite was closed.
    expect(openState(t.root, '.helenite').get(o.id)!.signedIn!.people).toEqual(['sam@x.example', 'ana@x.example']);
    set((s) => (s.failSecret = false));
    forget();
    await central().apply();
    expect(steps()).toEqual(['set SIGN_IN_PEOPLE', 'stranger asks']);
    expect(central().failed.size).toBe(0);
  });

  it('waits for work on the app that is going on', async () => {
    const update = t.deploys.update(o);
    await central().add(['leo@x.example']);
    await central().apply();
    await update;
    expect(secrets().SIGN_IN_PEOPLE).toBe('sam@x.example,ana@x.example,leo@x.example');
    expect(central().failed.size).toBe(0);
  });

  it('for one app: people of its own, no one, and the list again', async () => {
    await central().choose(o, 'own', ['leo@x.example']);
    expect(o).toMatchObject({ who: 'own', people: ['leo@x.example'] });
    expect(secrets().SIGN_IN_PEOPLE).toBe('leo@x.example');
    await central().drop('ana@x.example');
    expect(central().behind(o)).toBe(false);
    await central().choose(o, 'none', []);
    expect(secrets().SIGN_IN_PEOPLE).toBeUndefined();
    expect(o).toMatchObject({ who: 'none', people: null, signedIn: { people: [] } });
    // With no one it needs nothing of Sign-in, also in an update.
    t.signIn.data = undefined;
    t.signIn.secrets.clear();
    await t.deploys.update(o);
    expect(secrets().SIGN_IN_PEOPLE).toBeUndefined();
    await expect(central().choose(o, 'list', [])).rejects.toThrow('No one is on the list');
    await central().add(['sam@x.example']);
    await central().choose(o, 'list', []);
    expect(secrets().SIGN_IN_PEOPLE).toBe('sam@x.example');
  });

  it('is not taken from an empty list, as on a second Mac where Sign-in was never set up', async () => {
    t.signIn.data = undefined;
    await central().read();
    expect(central().behind(o)).toBe(false);
    await central().apply();
    expect(steps()).toEqual([]);
  });

  it('leaves no trace of the secret', async () => {
    set((s) => (s.failSecret = true));
    await central().setClient(ID, `${SECRET}2`);
    await central().apply();
    const e = await t.deploys.update(o).then(() => null, (x) => x);
    const files = fs.readdirSync(path.join(t.root, '.helenite')).filter((f) => f.endsWith('.json')).map((f) => read(`.helenite/${f}`));
    expect(JSON.stringify([e.message, e.stack, e.stdout, e.cause, o, cloud(), files, t.signIn.data, [...central().failed]])).not.toContain('very_secret');
  });

  it('hides the three from Secrets', async () => {
    expect((await t.deploys.secrets(o)).map((s) => s.name)).toEqual(['API_KEY', 'WEB_EMAIL']);
    await expect(t.deploys.setSecret(o, 'SIGN_IN_PEOPLE', 'x@x.example')).rejects.toThrow('set in Sign-in');
    expect(steps()).toEqual([]);
  });
});

describe('apps that do not use it', () => {
  it('an own Worker that does not take part behaves as before', async () => {
    write('Apps/Media/package.json', '{}');
    const o = await t.deploys.put(request());
    expect(steps()).toEqual(['deploy']);
    expect(Object.keys(o)).not.toContain('who');
    await expect(t.deploys.setPeople(o, ['sam@x.example'])).rejects.toThrow('own code decides');
    await t.deploys.setSecret(o, 'SIGN_IN_PEOPLE', 'x'); // A name of its own.
    expect((await t.deploys.secrets(o)).map((s) => s.name)).toEqual(['SIGN_IN_PEOPLE']);
  });

  it('an app from before keeps its people until it is changed, and then always the account', async () => {
    const o = await t.deploys.put(anyRequest());
    expect(o.who).toBeUndefined();
    await central().add(['leo@x.example']);
    await central().apply();
    await t.deploys.update(o);
    expect(o.people).toEqual(['sam@x.example', 'ana@x.example']);
    await central().choose(o, 'list', []);
    expect(o).toMatchObject({ who: 'list', people: ['sam@x.example', 'leo@x.example'] });
    expect(JSON.parse(read('.helenite/deploy.json')!).online[0].people).toEqual(o.people);
    await expect(central().choose(o, 'none', [])).rejects.toThrow('Choose who');
  });

  it('a list of what is online from before is read as it was', () => {
    const old = { version: 1, online: [{ id: 'media-sync', source: { kind: 'worker', folder: 'Apps/Media', id: 'media', name: 'Media' }, provider: 'cloudflare', account: 'Sam@x.example', project: ACCOUNT, people: null, url: URL, made: { worker: 'found' }, marks: {}, at: 1 }] };
    write('.helenite/deploy.json', JSON.stringify(old));
    const o = openState(t.root, '.helenite').all()[0]!;
    expect(o).toEqual(old.online[0]);
    expect(central().behind(o)).toBe(false);
  });
});

it('is a screen of the view, and who is picked is kept for Back', () => {
  expect(parseState({ screen: 'sign-in' })).toEqual({ screen: 'sign-in' });
  const draft = { folder: 'Apps/Media', provider: 'cloudflare', project: ACCOUNT, newProject: false, extra: {}, others: [], who: 'list' };
  expect(parseState({ screen: 'check', draft })).toEqual({ screen: 'check', draft });
  expect(parseState({ screen: 'check', draft: { ...draft, who: 'all' } })).toEqual({ screen: 'check', draft: { ...draft, who: undefined } });
});
