// An address of the user's own for an app with its own Worker, against the stand-in for Cloudflare.
import { beforeEach, describe, expect, it } from 'vitest';
import { hostOf, addressOf } from '../src/domains';
import type { Online } from '../src/providers/types';
import { routeFits, type Look } from '../src/providers/worker-domain';
import { ACCOUNT, cloud, read, request as anyRequest, set, t, write, ZONE } from './cloudflare-stage';

const HOST = 'tools.rivera.example';
const id = (c: string) => c.repeat(32);
let o: Online;

const web = () => (cloud().calls as string[]).filter((c) => !c.startsWith('wrangler') && c !== 'stranger asks');
const changes = () => web().filter((c) => !c.startsWith('GET'));
const forget = () => set((s) => (s.calls = []));
const look = async (host = HOST): Promise<Look> => {
  const got = await t.deploys.domains.check(o, host);
  if ('problem' in got) throw new Error(got.problem.text);
  return got.look;
};
const why = async (host = HOST) => {
  const got = await t.deploys.domains.check(o, host);
  if (!('problem' in got)) throw new Error('no problem');
  return got.problem;
};
const agree = async () => (await look()).inUse.map((x) => x.key);
const saved = () => JSON.parse(read('.helenite/deploy.json')!).online[0].domain;
const no = (status: number, message: string, code = 10000) => ({ status, body: { success: false, errors: [{ code, message }], result: null } });

beforeEach(async () => {
  write('Apps/Media/app.md', '---\nhelenite-app: 1\nid: media\nname: Media\n---\n');
  write('Apps/Media/index.js', 'export default {}');
  write('Apps/Media/wrangler.jsonc', JSON.stringify({ name: 'media-sync', main: 'index.js', compatibility_date: '2026-12-01' }));
  o = await t.deploys.put(anyRequest({ source: t.deploys.sources().find((s) => s.kind === 'worker')!, people: null }));
  forget();
});

it('reads an address the way people paste one, and refuses what cannot be one', () => {
  expect(hostOf(' HTTPS://Tools.Example.com/path?x=1 ')).toBe('tools.example.com');
  expect(hostOf('example.com.')).toBe('example.com');
  for (const bad of ['', 'tools', 'a b.example.com', '-x.example.com']) expect(() => hostOf(bad)).toThrow('Write an address');
  expect(() => hostOf('*.example.com')).toThrow('without *');
  expect(() => hostOf('x.sam.workers.dev')).toThrow('of your own');
});

it('knows which routes take an address', () => {
  for (const p of ['tools.example.com/*', 'https://tools.example.com/api', '*.example.com/*', '*example.com/*', '*/*', 'TOOLS.example.com']) expect(routeFits(p, 'tools.example.com'), p).toBe(true);
  for (const p of ['example.com/*', 'shop.example.com/*', '*.tools.example.com/*', 'toolsxexample.com/*']) expect(routeFits(p, 'tools.example.com'), p).toBe(false);
});

describe('a free address', () => {
  it('is only looked at by Check', async () => {
    expect(await look()).toEqual({ host: HOST, zone: { id: ZONE, name: 'rivera.example' }, ours: null, inUse: [], kept: [] });
    expect(changes()).toEqual([]);
    expect(o.domain).toBeUndefined();
  });

  it('is added, waits, then works, and the workers.dev address stays the record’s', async () => {
    const { url } = o;
    t.edge[HOST] = 'unable to verify the first certificate';
    await t.deploys.domains.add(o, HOST, []);
    expect(changes()).toEqual(['PUT /workers/domains']);
    expect(saved()).toMatchObject({ host: HOST, state: 'waiting', zone: { name: 'rivera.example' } });
    await t.deploys.domains.look(o);
    expect(o.domain!.state).toBe('waiting');
    expect(addressOf(o)).toBe(url);
    t.edge[HOST] = 522;
    await t.deploys.domains.look(o);
    expect(o.domain!.state).toBe('waiting');
    delete t.edge[HOST];
    await t.deploys.domains.look(o);
    expect(saved().state).toBe('active');
    expect([o.url, addressOf(o)]).toEqual([url, `https://${HOST}`]);
  });

  it('sends no flag that would take something over', async () => {
    let sent: any;
    const call = t.services.accounts.call;
    t.services.accounts.call = (a, m, args: any) => (args?.method === 'PUT' && (sent = args.body), call(a, m, args));
    await t.deploys.domains.add(o, HOST, []);
    expect(sent).toEqual({ hostname: HOST, service: 'media-sync', zone_id: ZONE, zone_name: 'rivera.example', enabled: true, previews_enabled: false });
  });

  it('says it failed after an hour without a certificate, and works after all when it comes', async () => {
    await t.deploys.domains.add(o, HOST, []);
    o.domain!.since = Date.now() - 61 * 60_000;
    t.edge[HOST] = 'self signed';
    await t.deploys.domains.look(o);
    expect(o.domain).toMatchObject({ state: 'failed', why: expect.stringContaining('No certificate after an hour'), link: { url: `https://dash.cloudflare.com/${ACCOUNT}/${ZONE}/ssl-tls/edge-certificates` } });
    delete t.edge[HOST];
    await t.deploys.domains.look(o);
    expect(o.domain).toMatchObject({ state: 'active' });
    expect(o.domain!.why).toBeUndefined();
  });

  it('is one for each app', async () => {
    await t.deploys.domains.add(o, HOST, []);
    await expect(t.deploys.domains.add(o, 'two.rivera.example', [])).rejects.toThrow('has the address');
  });
});

describe('an address in use', () => {
  it.each(['A', 'AAAA', 'CNAME', 'HTTPS', 'SVCB'])('names a %s record, and replaces it only when that was agreed', async (type) => {
    t.records[HOST] = [{ id: id('1'), type, content: 'there' }, { id: id('2'), type: 'TXT', content: 'mail' }];
    const l = await look();
    expect(l.inUse).toMatchObject([{ text: `DNS record: ${type} to there`, then: `DNS record: ${type} to there is replaced` }]);
    expect(l.kept).toEqual(['DNS record: TXT']);
    await expect(t.deploys.domains.add(o, HOST, [])).rejects.toThrow('Nothing was replaced');
    expect(changes()).toEqual([]);
    expect(o.domain).toBeUndefined();
    await t.deploys.domains.add(o, HOST, l.inUse.map((x) => x.key));
    expect(o.domain!.state).toBe('waiting');
    expect(t.records[HOST]).toMatchObject([{ type: 'TXT' }]);
  });

  it('never replaces an NS record, also when asked to', async () => {
    t.records[HOST] = [{ id: id('1'), type: 'NS', content: 'ns1.else.example' }];
    const l = await look();
    expect(l.inUse[0]!.then).toBeNull();
    expect(l.link!.url).toContain('/dns/records');
    await expect(t.deploys.domains.add(o, HOST, l.inUse.map((x) => x.key))).rejects.toThrow('Nothing was replaced');
    expect(changes()).toEqual([]);
  });

  it('sees the wildcard record that answers for it, and only the closest one', async () => {
    t.records['*.rivera.example'] = [{ id: id('1'), type: 'A', content: '192.0.2.1' }];
    expect((await look()).inUse).toMatchObject([{ kind: 'wildcard', text: 'DNS record for *.rivera.example: A to 192.0.2.1' }]);
    expect((await look('a.b.rivera.example')).inUse).toHaveLength(1);
    t.records['*.b.rivera.example'] = [{ id: id('2'), type: 'TXT', content: 'x' }];
    expect((await look('a.b.rivera.example')).inUse).toEqual([]);
    expect((await look('rivera.example')).inUse).toEqual([]);
    await t.deploys.domains.add(o, HOST, await agree());
    expect(o.domain!.state).toBe('waiting');
    expect(t.records['*.rivera.example']).toHaveLength(1);
  });

  it('deletes a route for this address alone, last, and leaves the others', async () => {
    t.routes = [{ id: id('1'), pattern: `${HOST}/api/*`, script: 'old-tools' }, { id: id('2'), pattern: 'shop.rivera.example/*', script: 'shop' }, { id: id('3'), pattern: `${HOST}/x`, script: 'media-sync' }];
    const l = await look();
    expect(l.inUse.map((x) => x.text)).toEqual([`Route: ${HOST}/api/*, to the Worker old-tools`]);
    await t.deploys.domains.add(o, HOST, l.inUse.map((x) => x.key));
    expect(changes()).toEqual(['PUT /workers/domains', `DELETE /zones/${ZONE}/workers/routes/${id('1')}`]);
    expect(t.routes.map((r) => r.id)).toEqual([id('2'), id('3')]);
  });

  it('never deletes a wildcard route', async () => {
    t.routes = [{ id: id('1'), pattern: '*.rivera.example/*', script: 'front' }, { id: id('2'), pattern: `${HOST}/*`, script: null }];
    const l = await look();
    expect(l.inUse.map((x) => !!x.then)).toEqual([false, true]);
    expect(l.link!.label).toBe('Open the routes in Cloudflare');
    await expect(t.deploys.domains.add(o, HOST, l.inUse.map((x) => x.key))).rejects.toThrow('Nothing was replaced');
    expect(changes()).toEqual([]);
  });

  it('names the Worker it belongs to, and moves it when agreed', async () => {
    set((s) => (s.domains[HOST] = 'shop'));
    t.records[HOST] = [{ id: id('1'), type: 'AAAA', content: '100::' }];
    expect((await look()).inUse.map((x) => x.text)).toEqual(['Own domain of the Worker shop']);
    await expect(t.deploys.domains.add(o, HOST, [])).rejects.toThrow('Worker shop');
    expect(cloud().domains[HOST]).toBe('shop');
    t.records[HOST] = [];
    await t.deploys.domains.add(o, HOST, await agree());
    expect(cloud().domains[HOST]).toBe('media-sync');
  });

  it('stops when something changed between Check and Replace', async () => {
    t.records[HOST] = [{ id: id('1'), type: 'A', content: '192.0.2.1' }];
    const agreed = await agree();
    t.records[HOST] = [{ id: id('1'), type: 'A', content: '192.0.2.99' }];
    await expect(t.deploys.domains.add(o, HOST, agreed)).rejects.toThrow('192.0.2.99');
    expect(changes()).toEqual([]);
  });

  it('is not taken over when it came after the last look', async () => {
    t.hook = (method) => {
      if (method === 'PUT') t.records[HOST] = [{ id: id('1'), type: 'A', content: '192.0.2.1' }];
      return undefined;
    };
    await t.deploys.domains.add(o, HOST, []);
    expect(o.domain).toMatchObject({ state: 'adding', fix: 'check', why: expect.stringContaining('192.0.2.1') });
    expect(cloud().domains).toEqual({});
  });

  it('says which record to delete when Cloudflare does not replace it', async () => {
    t.records[HOST] = [{ id: id('1'), type: 'CNAME', content: 'shop.example.net' }];
    t.hook = (method) => (method === 'PUT' ? no(409, 'externally managed DNS records', 100117) : undefined);
    await t.deploys.domains.add(o, HOST, await agree());
    expect(o.domain).toMatchObject({ state: 'adding', fix: 'retry', why: expect.stringContaining('DNS record: CNAME to shop.example.net. Delete it in Cloudflare'), link: { url: expect.stringContaining('/dns/records') } });
  });
});

describe('what is missing', () => {
  it('a domain that is not in the account: names those the token reaches', async () => {
    expect(await why('tools.other.example')).toMatchObject({ again: false, link: { label: 'Open your domains in Cloudflare' }, text: 'The token reaches no domain for this address in the account Rivera. It reaches rivera.example. Add the domain to Cloudflare, or add it to the token’s zones.' });
    t.zones = [];
    expect((await why()).text).toContain('Zone: Zone, Read');
  });

  it('a domain that is not active yet', async () => {
    t.zones[0]!.status = 'pending';
    expect((await why()).text).toContain('not active in Cloudflare yet');
  });

  it('a token, or one for this account', async () => {
    t.tokens = [];
    expect(await t.deploys.domains.needs(o)).toMatchObject({ needs: 'token', text: expect.stringContaining('Wrangler’s sign-in cannot') });
    t.tokens = [{ id: 't2', label: 'x', identity: 'b'.repeat(32) }];
    expect((await t.deploys.domains.needs(o))!.text).toContain('another account');
    t.tokens = null;
    expect(await t.deploys.domains.needs(o)).toMatchObject({ needs: 'settings' });
    // Nothing else of the app needs one.
    await t.deploys.update(o);
  });

  it.each<[string, (path: string) => boolean, string]>([
    ['domains', (p) => p === '/zones', 'The token may not read domains. In Cloudflare, add this to it: Zone: Zone, Read.'],
    ['DNS records', (p) => p.endsWith('/dns_records'), 'The token may not read DNS records. In Cloudflare, add this to it: Zone: DNS, Read.'],
    ['routes', (p) => p.endsWith('/workers/routes'), 'The token may not read routes. In Cloudflare, add this to it: Zone: Workers Routes, Edit.'],
    ['Workers', (p) => p === '/workers/domains', 'The token may not read Workers. In Cloudflare, add this to it: Account: Workers product, Editor role.'],
  ])('the permission for %s, by its name', async (_what, at, text) => {
    t.hook = (_m, p) => (at(p) ? no(403, 'Authentication error') : undefined);
    expect(await why()).toMatchObject({ text, again: true, link: { label: 'Open Cloudflare’s token page' } });
    expect(changes()).toEqual([]);
  });

  it('the two that adding may need, and goes on once they are there', async () => {
    t.hook = (m) => (m === 'PUT' ? no(403, 'Authentication error') : undefined);
    await t.deploys.domains.add(o, HOST, []);
    expect(o.domain).toMatchObject({ state: 'adding', fix: 'retry', why: expect.stringContaining('Editor role, and Zone: Workers Routes, Edit') });
    t.hook = null;
    await t.deploys.domains.retry(o);
    expect(o.domain!.state).toBe('waiting');
  });

  it('a token that is no longer good is not called a missing permission', async () => {
    t.hook = () => no(401, 'Invalid API Token', 1000);
    expect((await why()).text).toContain('does not accept the token any more');
  });
});

describe('stopping halfway', () => {
  beforeEach(() => {
    t.records[HOST] = [{ id: id('1'), type: 'A', content: '192.0.2.1' }];
    t.routes = [{ id: id('1'), pattern: `${HOST}/*`, script: 'old-tools' }];
  });

  it('before it was added: says so, and Try again goes on with what was agreed', async () => {
    const agreed = await agree();
    t.hook = (m) => { if (m === 'PUT') throw new Error('getaddrinfo ENOTFOUND api.cloudflare.com'); return undefined; };
    await t.deploys.domains.add(o, HOST, agreed);
    expect(saved()).toMatchObject({ state: 'adding', why: 'no connection to Cloudflare.', fix: 'retry', replaces: agreed });
    expect(t.routes).toHaveLength(1);
    // Something new since is not covered by what was agreed.
    t.hook = null;
    t.routes.push({ id: id('9'), pattern: `${HOST}/new`, script: 'new-one' });
    await t.deploys.domains.retry(o);
    expect(o.domain).toMatchObject({ state: 'adding', fix: 'check', why: expect.stringContaining('new-one') });
    t.routes.pop();
    await t.deploys.domains.retry(o);
    expect(o.domain!.state).toBe('waiting');
    expect([t.routes, t.records[HOST]]).toEqual([[], []]);
  });

  it('after it was added, with no answer: finds it there', async () => {
    t.routes = [];
    const agreed = await agree();
    t.hook = (m) => {
      if (m !== 'PUT') return undefined;
      set((s) => (s.domains[HOST] = 'media-sync'));
      throw new Error('socket hang up');
    };
    await t.deploys.domains.add(o, HOST, agreed);
    expect(o.domain!.state).toBe('waiting');
  });

  it('before the route was deleted: says what is left, and Try again deletes it', async () => {
    const agreed = await agree();
    t.hook = (m, p) => (m === 'DELETE' && p.includes('/routes/') ? no(500, 'Try later', 1) : undefined);
    await t.deploys.domains.add(o, HOST, agreed);
    expect(o.domain).toMatchObject({ state: 'failed', fix: 'retry', why: expect.stringContaining('old-tools') });
    t.hook = null;
    forget();
    await t.deploys.domains.retry(o);
    expect(changes()).toEqual([`DELETE /zones/${ZONE}/workers/routes/${id('1')}`]);
    expect(o.domain).toMatchObject({ state: 'waiting' });
  });
});

describe('changed in Cloudflare', () => {
  beforeEach(async () => {
    await t.deploys.domains.add(o, HOST, []);
    await t.deploys.domains.look(o);
  });
  it.each<[string, () => void, string]>([
    ['taken off', () => set((s) => (s.domains = {})), 'taken off in Cloudflare'],
    ['given to another Worker', () => set((s) => (s.domains[HOST] = 'shop')), 'Worker shop now'],
    ['behind a route', () => (t.routes = [{ id: id('1'), pattern: '*/*', script: 'front' }]), 'comes before it'],
    ['turned off', () => (t.hook = (m, p) => (p === '/workers/domains' && m === 'GET' ? { status: 200, body: { success: true, result: [{ id: 'x', hostname: HOST, service: 'media-sync', enabled: false }] } } : undefined)), 'turned off'],
  ])('%s', async (_n, change, text) => {
    change();
    await t.deploys.domains.look(o);
    expect(o.domain).toMatchObject({ state: 'failed', why: expect.stringContaining(text) });
  });
});

describe('Remove', () => {
  beforeEach(() => t.deploys.domains.add(o, HOST, []));

  it('takes off the address alone, and the workers.dev one and updates go on', async () => {
    forget();
    expect(await t.deploys.domains.remove(o)).toBeNull();
    expect(changes()).toEqual(['DELETE /workers/domains/id-media-sync']);
    expect([saved(), cloud().domains, addressOf(o)]).toEqual([undefined, {}, o.url]);
    expect(cloud().workers['media-sync']).toBeTruthy();
    await t.deploys.update(o);
    expect(t.deploys.status(o)).toBe('online');
  });

  it('leaves an address that is another Worker’s by now', async () => {
    set((s) => (s.domains[HOST] = 'shop'));
    await t.deploys.domains.remove(o);
    expect(cloud().domains[HOST]).toBe('shop');
    expect(o.domain).toBeUndefined();
  });

  it('says so when the DNS record is still there', async () => {
    t.records[HOST] = [{ id: id('1'), type: 'AAAA', content: '100::' }];
    expect(await t.deploys.domains.remove(o)).toContain('still has the DNS record');
  });

  it('names the role it needs when it is refused, and keeps the address', async () => {
    t.hook = (m) => (m === 'DELETE' ? no(403, 'Authentication error') : undefined);
    await expect(t.deploys.domains.remove(o)).rejects.toThrow('Account: Workers product, Admin role');
    expect(o.domain!.host).toBe(HOST);
  });

  it('goes first when the whole app is removed', async () => {
    expect(t.deploys.provider('cloudflare', 'worker').leaves(o)).toEqual([`the certificate for ${HOST}`]);
    forget();
    await t.deploys.remove(o);
    const all = (cloud().calls as string[]).filter((c) => /^DELETE|^wrangler delete/.test(c));
    expect(all[0]).toBe('DELETE /workers/domains/id-media-sync');
    expect(all[1]).toMatch(/^wrangler delete media-sync/);
    expect([cloud().domains, cloud().workers, t.deploys.state.all()]).toEqual([{}, {}, []]);
  });

  it('is not touched by an update', async () => {
    forget();
    await t.deploys.update(o);
    expect(web()).toEqual([]);
    expect(cloud().domains[HOST]).toBe('media-sync');
    expect(cloud().workers['media-sync'].config.routes).toBeUndefined();
  });
});
