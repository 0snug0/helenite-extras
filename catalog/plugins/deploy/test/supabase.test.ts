// Supabase with pages on Netlify, and Netlify alone, whole, against stand-ins for both tools and a real Postgres.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as rules from '../src/providers/supabase-schema';
import { region } from '../src/providers/supabase-tool';
import { changes, cloud, note, REF, request, rows, set, t, tables } from './supabase-stage';

const provider = () => t.deploys.provider('supabase-netlify');
const record = () => fs.readFileSync(path.join(t.root, '.helenite/deploy.json'), 'utf8');

describe('putting an app online on Supabase and Netlify', () => {
  it('checks without changing anything, with the warnings of both', async () => {
    const c = await t.deploys.check(request());
    expect(c.costs).toEqual(['Netlify’s free plan counts each update: about 20 a month, shared by all your sites.', 'A free Supabase project pauses after a week without use.']);
    expect(c.creates).toEqual(['Tables with row security in the project rivera-home', 'A site on Netlify']);
    expect(c.after).toEqual(['Add the app’s address in Supabase. Google sign-in is already on']);
    expect([c.project, c.first]).toEqual(['rivera-home', []]);
    t.google = false;
    expect((await t.deploys.check(request())).after).toEqual(['Turn on Google sign-in in Supabase and add the app’s address']);
    expect(changes()).toEqual([]);
  });

  it('says what a paid plan costs, and that a sleeping project has to be resumed first', async () => {
    set((s) => { s.teams = [{ slug: 'a', name: 'A', type_name: 'Pro' }, { slug: 'b', name: 'B', type_name: 'Free' }]; s.projects[0].status = 'INACTIVE'; });
    const c = await t.deploys.check(request());
    expect(c.costs[0]).toContain('cost money');
    expect(c.creates[1]).toBe('A site on Netlify, in the team A');
    expect(c.first![0]!.text).toContain('paused');
    await expect(t.deploys.put(request())).rejects.toThrow('is paused');
    expect(changes()).toEqual([]);
  });

  it('refuses strangers before a note is sent, and keeps notes out of the pages', async () => {
    let asked = -1;
    t.hook = async (sql) => {
      const said = Buffer.from(/decode\('([^']+)'/.exec(sql)?.[1] ?? '', 'base64').toString();
      if (/SECRET|STORED|HELLO/.test(said) && asked < 0) asked = cloud().calls.filter((c: string) => c.includes('/rest/v1/')).length;
    };
    const o = await t.deploys.put(request());
    expect(asked).toBe(3);
    expect(o.url).toBe(`https://${o.id}.netlify.app`);
    expect(o.host).toEqual({ account: 'sam@netlify.example', team: 'rivera' });
    expect(await note('Chores/Dishes.md')).toMatchObject({ app: o.id, text: 'SECRET-DISHES', author: 'sam@x.example' });
    expect(await rows('select path from public.helenite_notes')).toHaveLength(1);
    expect(await rows('select value from public.helenite_store')).toEqual([{ value: '"STORED-VALUE"' }]);
    expect((await rows('select people from helenite_deploy.access'))[0].people).toEqual(['sam@x.example', 'ana@x.example']);
    const [site] = cloud().sites;
    expect(site.files._redirects).toBe('/* /index.html 200\n');
    expect(site.files._headers).toContain(`connect-src 'self' https://${REF}.supabase.co;`);
    expect(site.files['index.html']).toContain('sb_publishable_test');
    const { calls } = cloud();
    for (const secret of ['SECRET', 'STORED-VALUE', 'HELLO-SETTING', 'Dishes', 'sam@', 'ana@', 'Chores/', 'sb_secret']) expect(JSON.stringify(site)).not.toContain(secret);
    for (const secret of ['SECRET', 'STORED-VALUE', 'ana@', 'Dishes']) expect(calls.join('\n')).not.toContain(secret);
    expect(record()).not.toMatch(/sb_|SECRET/);
    expect(t.deploys.status(o)).toBe('online');
    // Without it, version 3 of the tool works on the local stack.
    for (const c of calls.filter((x: string) => x.startsWith('supabase db'))) expect(c).toContain(`--remote=${REF}`);
  });

  it('sends no note when the database answers a stranger, or does not answer', async () => {
    const { ask } = t.services;
    t.services.ask = async (url) => (url.includes('/rest/v1/') ? { status: 200, location: null, text: '[]' } : ask(url));
    await expect(t.deploys.put(request())).rejects.toThrow('No notes were sent');
    expect(await rows('select * from public.helenite_notes')).toEqual([]);
    expect(await rows('select * from public.helenite_apps')).toEqual([]);
    t.services.ask = async () => ({ status: 401, location: null, text: '{"message":"Invalid API key"}' });
    await expect(t.deploys.update(t.deploys.state.all()[0]!)).rejects.toThrow('No notes were sent');
    expect(cloud().sites).toEqual([]);
    expect(t.deploys.status(t.deploys.state.all()[0]!)).toBe('never');
    await t.deploys.remove(t.deploys.state.all()[0]!);
    expect(await tables()).toEqual([]);
  });

  it('says what is left to do for sign-in, until it is done', async () => {
    t.google = false;
    const o = await t.deploys.put(request());
    expect(o.todo).toMatchObject({ text: expect.stringContaining(`https://${REF}.supabase.co/auth/v1/callback`), url: expect.stringContaining('provider=Google') });
    t.google = true;
    await t.deploys.bringBack(o);
    expect(o.todo?.text).toBe(`People cannot sign in yet. Add ${o.url}/ to the Redirect URLs in Supabase.`);
    t.addresses = [`${o.url}/`];
    t.signUps = false;
    await t.deploys.bringBack(o);
    expect(o.todo?.text).toContain('Allow new users');
    t.signUps = true;
    await t.deploys.bringBack(o);
    expect(o.todo).toBeUndefined();
  });

  it('makes a new project, and keeps its password nowhere', async () => {
    const r = request({ project: 'helenite-abc123', newProject: true });
    const c = await t.deploys.check(r);
    expect(c.creates[0]).toContain('The Supabase project helenite-abc123');
    expect(c.costs.join()).toContain('monthly bill');
    const o = await t.deploys.put(r);
    expect([o.project, o.made.project]).toEqual(['newprojectrefabcdefg', 'newprojectrefabcdefg']);
    const password = /--db-password (\S+)/.exec(cloud().calls.find((x: string) => x.includes('projects create')))![1]!;
    expect(password.length).toBeGreaterThan(40);
    expect(record()).not.toContain(password);
    expect(provider().leaves(o).join()).toContain('the project newprojectrefabcdefg');
    await expect(t.deploys.check(r)).rejects.toThrow('Pick it in the list');
  });

  it('finds a new project that a try that stopped has made, and does not guess an organization', async () => {
    set((s) => { s.orgs.push({ id: 'two', name: 'Shop' }); });
    await expect(t.deploys.put(request({ project: 'helenite-abc123', newProject: true }))).rejects.toThrow('more than one Supabase organization');
    expect(cloud().projects).toHaveLength(1);
    set((s) => { s.projects.push({ id: 'z'.repeat(20), ref: 'z'.repeat(20), name: 'helenite-abc123', status: 'ACTIVE_HEALTHY' }); });
    const o = t.deploys.state.all()[0]!;
    await t.deploys.update(o);
    expect(o.project).toBe('z'.repeat(20));
    expect(cloud().projects).toHaveLength(2);
  });

  it('leaves tables it did not make alone', async () => {
    await t.db.exec('create table public.helenite_notes (mine int)');
    await expect(t.deploys.put(request())).rejects.toThrow('did not make');
    await t.deploys.remove(t.deploys.state.all()[0]!);
    expect(await tables()).toEqual(['helenite_notes']);
  });

  it('refuses rules of a newer version', async () => {
    const o = await t.deploys.put(request());
    await t.db.exec(`comment on schema helenite_deploy is 'Made by the Deploy plugin of Helenite, rules ${rules.RULES_VERSION + 1}'`);
    await expect(t.deploys.update(o)).rejects.toThrow('newer version of this plugin');
  });
});

describe('what the providers say about this computer', () => {
  it('names the tool that is not ready, and what to run', async () => {
    expect(await provider().state()).toMatchObject({ state: 'ready', account: 'Sam@x.example', says: 'both signed in' });
    set((s) => (s.netlify = null));
    expect(await provider().state()).toMatchObject({ state: 'signed-out', what: 'Signed out of Netlify', command: 'netlify login' });
    fs.rmSync(path.join(t.root, '.bin/netlify'));
    expect(await provider().state()).toMatchObject({ state: 'missing', what: 'Netlify tool not installed', command: 'npm install -g netlify-cli' });
    expect(await t.deploys.provider('netlify').state()).toMatchObject({ state: 'missing' });
    set((s) => (s.supabase = null));
    expect(await provider().state()).toMatchObject({ state: 'signed-out', what: 'Signed out of Supabase', command: 'supabase login' });
    set((s) => (s.version = '2.114.0'));
    expect(await provider().state()).toMatchObject({ state: 'missing', what: 'Supabase tool is too old', command: 'brew upgrade supabase', message: expect.stringContaining('2.114.0') });
  });

  it('picks a region near the computer', () => {
    expect(['Europe/Paris', 'Asia/Tokyo', 'Australia/Perth', 'America/Lima'].map((z) => region(z).id)).toEqual(['eu-central-1', 'ap-southeast-1', 'ap-southeast-2', 'us-east-1']);
  });
});
