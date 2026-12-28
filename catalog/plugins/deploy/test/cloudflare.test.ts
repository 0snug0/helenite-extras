// Cloudflare, whole, against the stand-in for an account.
import { describe, expect, it } from 'vitest';
import { API, requestUrl } from '../src/cloudflare-token';
import { ACCOUNT, cloud, onlyDb, read, request, set, t, TEAM, write } from './cloudflare-stage';
import { rows } from './sqlite';

const note = (p: string) => rows(onlyDb(), 'SELECT * FROM notes WHERE path = ?1', [p])[0];
const edit = (p: string, text: string) => rows(onlyDb(), "UPDATE notes SET text = ?2, version = 'x' WHERE path = ?1", [p, text]);
const nothingLeft = () => {
  expect([t.dbs.size, t.apps.size, t.pins.length, Object.keys(cloud().workers).length, Object.keys(cloud().domains).length]).toEqual([0, 0, 0, 0, 0]);
};

describe('putting an app online on Cloudflare', () => {
  it('checks without changing anything, and warns about money', async () => {
    const c = await t.deploys.check(request());
    expect(c.creates.join('\n')).toMatch(/Worker[\s\S]*D1[\s\S]*Access[\s\S]*code sent by email/);
    expect(c.costs.join()).toContain('costs money');
    expect(c.first).toEqual([]);
    expect(t.calls().filter((x) => !x.startsWith('GET'))).toEqual([]);
  });

  it('says what has to be set up first', async () => {
    t.team = null;
    t.subdomain = null;
    const c = await t.deploys.check(request());
    expect(c.first!.map((f) => f.text).join()).toMatch(/workers\.dev[\s\S]*payment details/);
    await expect(t.deploys.put(request())).rejects.toThrow('workers.dev');
    await expect(t.deploys.put(request({ extra: { domain: 'app.rivera.example' } }))).rejects.toThrow('Zero Trust');
    nothingLeft();
  });

  it('closes it and asks as a stranger before a note is sent', async () => {
    const o = await t.deploys.put(request());
    expect(o.url).toBe(`https://${o.id}.rivera.workers.dev`);
    const { calls } = cloud();
    const at = (part: string) => calls.findIndex((c: string) => c.startsWith(part));
    expect(at('POST /access/apps')).toBeLessThan(at('wrangler deploy'));
    expect(at('wrangler deploy')).toBeLessThan(at('stranger asks'));
    const app = [...t.apps.values()][0];
    expect(app).toMatchObject({ domain: `${o.id}.rivera.workers.dev`, allowed_idps: [t.pins[0].id] });
    expect(app.policies).toMatchObject([{ decision: 'allow', include: [{ email: { email: 'sam@x.example' } }, { email: { email: 'ana@x.example' } }] }]);
    const w = cloud().workers[o.id];
    expect(w.config).toMatchObject({ account_id: ACCOUNT, workers_dev: true, preview_urls: false, assets: { run_worker_first: true, binding: 'ASSETS' }, vars: { TEAM: `https://${TEAM}`, AUD: app.aud } });
    for (const secret of ['SECRET', 'STORED-VALUE', 'HELLO-SETTING', 'Dishes', 'ana@']) expect(JSON.stringify(w)).not.toContain(secret);
    expect(note('Chores/Dishes.md')).toMatchObject({ text: 'SECRET-DISHES', readable: 1, author: 'sam@x.example' });
    expect(rows(onlyDb(), 'SELECT * FROM notes')).toHaveLength(1);
    expect(rows(onlyDb(), 'SELECT value FROM store')).toEqual([{ value: '"STORED-VALUE"' }]);
    expect(t.deploys.status(o)).toBe('online');
  });

  it('sends no note, and takes away what it made, when a stranger gets an answer', async () => {
    t.stranger = 'open';
    let sent = false;
    t.hook = (m, p) => ((sent ||= m === 'POST' && p.endsWith('/query') && t.dbs.size > 0 && rows(onlyDb(), "SELECT name FROM sqlite_master WHERE name = 'notes'").length > 0 && rows(onlyDb(), 'SELECT * FROM notes').length > 0), undefined);
    await expect(t.deploys.put(request())).rejects.toThrow('No notes were sent');
    expect(sent).toBe(false);
    nothingLeft();
  });

  it('takes away what a failed first try made, and works again after', async () => {
    set((s) => (s.failDeploy = 2));
    await expect(t.deploys.put(request())).rejects.toThrow('Uploading failed.');
    nothingLeft();
    const o = t.deploys.state.all()[0]!;
    expect(t.deploys.status(o)).toBe('never');
    set((s) => (s.failDeploy = 0));
    await t.deploys.update(o);
    expect(t.deploys.status(o)).toBe('online');
  });

  it('keeps everything when a later update fails', async () => {
    const o = await t.deploys.put(request());
    set((s) => (s.failDeploy = 3));
    write('Chores/New.md', 'new');
    await expect(t.deploys.update(o)).rejects.toThrow('Uploading failed.');
    expect([t.dbs.size, t.apps.size, Object.keys(cloud().workers).length]).toEqual([1, 1, 1]);
    expect(t.deploys.status(o)).toBe('failed');
  });

  it('says what could not be deleted, and Remove finishes it', async () => {
    set((s) => (s.failDeploy = 2));
    t.hook = (m, p) => (m === 'DELETE' && p.startsWith('/d1') ? { status: 500, body: { success: false, errors: [{ message: 'busy' }] } } : undefined);
    await expect(t.deploys.put(request())).rejects.toThrow(/could not all be deleted: the database \(busy\)/);
    t.hook = null;
    await t.deploys.remove(t.deploys.state.all()[0]!);
    nothingLeft();
  });
});

describe('an own domain', () => {
  const domain = 'app.rivera.example';
  it('is used, and let go by Remove', async () => {
    const o = await t.deploys.put(request({ extra: { domain } }));
    expect(o.url).toBe(`https://${domain}`);
    expect(cloud().workers[o.id].config).toMatchObject({ workers_dev: false, routes: [{ pattern: domain, custom_domain: true }] });
    await t.deploys.update(o);
    expect(t.deploys.provider('cloudflare').leaves(o).join()).toContain('certificate');
    await t.deploys.remove(o);
    expect([t.dbs.size, t.apps.size, cloud().workers, cloud().domains]).toEqual([0, 0, {}, {}]);
  });

  it('is never taken from something else', async () => {
    set((s) => (s.domains[domain] = 'their-shop'));
    await expect(t.deploys.check(request({ extra: { domain } }))).rejects.toThrow('belongs to the Worker their-shop');
    await expect(t.deploys.put(request({ extra: { domain } }))).rejects.toThrow('belongs to the Worker their-shop');
    expect(cloud().domains[domain]).toBe('their-shop');
    set((s) => delete s.domains[domain]);
    t.records[domain] = 'CNAME';
    await expect(t.deploys.check(request({ extra: { domain } }))).rejects.toThrow('DNS record (CNAME)');
    await expect(t.deploys.check(request({ extra: { domain: 'app.other.example' } }))).rejects.toThrow('not a domain of this');
  });

  it('leaves a rule in Access that it did not make alone', async () => {
    t.apps.set('theirs', { id: 'theirs', name: 'Shop', domain, policies: [] });
    await expect(t.deploys.put(request({ extra: { domain } }))).rejects.toThrow('did not make');
    expect([...t.apps.keys()]).toEqual(['theirs']);
  });
});

describe('a site', () => {
  it('goes online for anyone, with no rule and no database', async () => {
    write('Apps/Club/app.md', '---\nhelenite-app: 1\nid: club\nname: Club\n---\n');
    write('Apps/Club/content/site.json', '{}');
    write('Apps/Club/web/index.html', '<h1>Club');
    const o = await t.deploys.put(request({ source: t.deploys.sources().find((x) => x.kind === 'site')!, people: null }));
    expect(cloud().workers[o.id].files).toEqual({ 'index.html': '<h1>Club' });
    expect(cloud().workers[o.id].config).not.toHaveProperty('main');
    expect([t.dbs.size, t.apps.size]).toEqual([0, 0]);
    await t.deploys.remove(o);
    nothingLeft();
  });
});

describe('later', () => {
  it('brings changes back, and shuts a person out in both places', async () => {
    const o = await t.deploys.put(request());
    edit('Chores/Dishes.md', 'done');
    expect((await t.deploys.bringBack(o)).written).toEqual(['Chores/Dishes.md']);
    expect(read('Chores/Dishes.md')).toBe('done');
    await t.deploys.setPeople(o, ['sam@x.example']);
    expect([...t.apps.values()][0].policies[0].include).toEqual([{ email: { email: 'sam@x.example' } }]);
    expect(rows(onlyDb(), "SELECT value FROM meta WHERE name = 'people'")).toEqual([{ value: '["sam@x.example"]' }]);
  });

  it('reads large notes in parts', async () => {
    for (let i = 0; i < 12; i++) write(`Chores/Big ${i}.md`, `${i}`.repeat(800_000).slice(0, 800_000));
    const o = await t.deploys.put(request());
    edit('Chores/Big 11.md', 'small');
    expect((await t.deploys.bringBack(o)).written).toEqual(['Chores/Big 11.md']);
  });

  it('removes only what it made', async () => {
    t.pins.push({ id: '1'.repeat(32), type: 'onetimepin' });
    set((s) => (s.workers['their-shop'] = {}));
    const o = await t.deploys.put(request());
    t.apps.set('theirs', { id: 'theirs', domain: 'x', name: 'x' });
    edit('Chores/Dishes.md', 'last words');
    await t.deploys.remove(o);
    expect(read('Chores/Dishes.md')).toBe('last words');
    expect([t.dbs.size, [...t.apps.keys()], t.pins.length, Object.keys(cloud().workers)]).toEqual([0, ['theirs'], 1, ['their-shop']]);
    expect(t.deploys.state.all()).toEqual([]);
  });

  it('asks again when Cloudflare says too many requests', async () => {
    let n = 0;
    t.hook = (_, p) => (p === '/access/organizations' && n++ < 2 ? { status: 429, body: { success: false, errors: [{ message: 'slow down' }] } } : undefined);
    expect((await t.deploys.check(request())).first).toEqual([]);
  });
});

describe('whether it can be used', () => {
  const state = () => t.deploys.provider('cloudflare').state();
  it('says what is missing', async () => {
    expect(await state()).toEqual({ state: 'ready', account: 'Sam@x.example' });
    t.tokens = [];
    expect(await state()).toMatchObject({ state: 'needs', short: 'Needs a token' });
    t.tokens = null;
    expect(await state()).toMatchObject({ state: 'needs', settings: true, message: expect.stringContaining('all projects') });
    t.tokens = [{ id: 't2', label: '', identity: 'b'.repeat(32) }];
    expect(await state()).toMatchObject({ state: 'needs', short: 'Token for another account' });
    set((s) => (s.email = null));
    expect(await state()).toMatchObject({ state: 'signed-out' });
  });

  it('asks Cloudflare for nothing but what it uses', () => {
    expect(requestUrl({ method: 'GET', path: '/access/organizations' }, ACCOUNT)).toBe(`${API}/accounts/${ACCOUNT}/access/organizations`);
    for (const [method, path] of [['DELETE', '/access/organizations'], ['GET', '/tokens'], ['DELETE', `/zones/${ACCOUNT}`], ['POST', `/zones/${ACCOUNT}/dns_records`], ['GET', '/access/apps/../../../user']] as const) {
      expect(() => requestUrl({ method, path }, ACCOUNT)).toThrow('does not ask');
    }
  });

  it('writes the skill that names what to leave alone', async () => {
    const o = await t.deploys.put(request());
    t.deploys.saveSkill(t.deploys.provider('cloudflare'));
    const text = read('.claude/skills/deploy-cloudflare/SKILL.md')!;
    expect(text).toMatch(/^---\nname: deploy-cloudflare\n/);
    expect(text).toContain(o.id);
    expect(text).toContain('.helenite/deploy.json');
  });
});
