// AWS Amplify Hosting, for a site and for an app with Supabase's data, against stand-ins for both tools and a real Postgres.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SPA_RULES } from '../src/providers/aws';
import { cloud, note, request, set, t, tables, write } from './supabase-stage';

const provider = (id = 'aws') => t.deploys.provider(id);
const calls = () => cloud().calls.filter((c: string) => c.startsWith('aws ')) as string[];
const made = () => calls().filter((c) => /create|update-app|delete|start-deployment/.test(c));
const site = (more = {}) => {
  write('Apps/Club/app.md', '---\nhelenite-app: 1\nid: club\nname: Club\n---\n');
  write('Apps/Club/content/site.json', '{}');
  write('Apps/Club/web/index.html', '<h1>Club</h1>');
  return request({ source: t.deploys.sources().find((s) => s.kind === 'site')!, provider: 'aws', account: '', project: '', people: null, extra: { profile: 'home' }, ...more });
};
const app = () => request({ provider: 'supabase-aws', extra: { profile: 'home' } });
const accounts = (all: unknown[]) => vi.stubGlobal('window', { helenite: { accounts: { forThisVault: async () => all } } });
afterEach(() => vi.unstubAllGlobals());

describe('a site on AWS Amplify', () => {
  it('checks without making anything, names the profile, the account and the region, and warns about cost', async () => {
    const c = await t.deploys.check(site());
    expect(c.costs[0]).toContain('AWS can bill');
    expect(c.facts).toEqual(['AWS account 111122223333, profile home, region eu-west-1.']);
    expect(made()).toEqual([]);
    for (const call of calls().filter((x) => !x.includes('list-profiles'))) expect(call).toContain('--profile home');
  });

  it('asks for a profile and a region, and takes neither from the computer', async () => {
    await expect(t.deploys.check(site({ extra: {} }))).rejects.toThrow('Pick an AWS profile');
    await expect(t.deploys.check(site({ extra: { profile: 'work' } }))).rejects.toThrow('has no region');
    set((s) => (s.aws.profiles.home.expired = true));
    await expect(t.deploys.check(site())).rejects.toThrow('aws sso login --profile home');
    expect(made()).toEqual([]);
  });

  it('puts it online as a zip, and takes down only what it made', async () => {
    set((s) => s.aws.apps.push({ appId: 'dother', name: 'other', account: '111122223333', region: 'eu-west-1', jobs: {} }));
    const o = await t.deploys.put(site());
    const [, one] = cloud().aws.apps;
    expect(o.url).toBe(`https://main.${one.appId}.amplifyapp.com`);
    expect(o.host).toEqual({ account: '111122223333', team: 'home', region: 'eu-west-1' });
    expect(one.files['index.html']).toBe('<h1>Club</h1>');
    expect(one.files['customHttp.yml']).toContain('X-Content-Type-Options');
    expect(one.rules).toBeUndefined();
    expect(one.tags).toBe(`helenite-deploy=${o.id}`);
    expect(t.deploys.status(o)).toBe('online');
    const before = made().length;
    await t.deploys.update(o);
    expect(made()).toHaveLength(before);
    write('Apps/Club/web/index.html', '<h1>New</h1>');
    await t.deploys.update(o);
    expect(cloud().aws.apps[1].files['index.html']).toBe('<h1>New</h1>');
    await t.deploys.remove(o);
    expect(cloud().aws.apps.map((a: any) => a.appId)).toEqual(['dother']);
    expect(t.deploys.state.all()).toEqual([]);
  });

  it('finishes a try that stopped, with the one app', async () => {
    set((s) => (s.fail = 'start-deployment'));
    await expect(t.deploys.put(site())).rejects.toThrow('InternalFailureException');
    set((s) => delete s.fail);
    await t.deploys.update(t.deploys.state.all()[0]!);
    expect(cloud().aws.apps).toHaveLength(1);
    expect(Object.values(cloud().aws.apps[0].jobs)).toEqual(['CANCELLED', 'SUCCEED']);
    set((s) => (s.aws.ends = 'FAILED'));
    write('Apps/Club/web/index.html', '<h1>New</h1>');
    await expect(t.deploys.update(t.deploys.state.all()[0]!)).rejects.toThrow('could not put the pages online');
  });

  it('keeps to the account it was put online in', async () => {
    const o = await t.deploys.put(site());
    set((s) => (s.aws.profiles.home.account = '999988887777'));
    await expect(t.deploys.remove(o)).rejects.toThrow('put online in the AWS account 111122223333');
    expect(cloud().aws.apps).toHaveLength(1);
  });
});

describe('an app on Supabase, pages on AWS', () => {
  it('sends the pages to AWS with the rewrite and the headers, and the notes to Supabase only', async () => {
    expect(await provider('supabase-aws').state()).toMatchObject({ state: 'ready', says: 'signed in · 2 profiles' });
    expect((await t.deploys.check(app())).creates).toEqual(['Tables with row security in the project rivera-home', 'An app in AWS Amplify Hosting, with one branch']);
    const o = await t.deploys.put(app());
    const [one] = cloud().aws.apps;
    expect(JSON.parse(one.rules)).toEqual(SPA_RULES);
    expect(one.headers).toContain("connect-src 'self' https://");
    expect(one.files['index.html']).toContain('sb_publishable_test');
    expect(JSON.stringify(one)).not.toContain('SECRET');
    expect(await note('Chores/Dishes.md')).toMatchObject({ text: 'SECRET-DISHES' });
    expect(o.todo!.text).toContain(o.url);
    await t.deploys.remove(o);
    expect(cloud().aws.apps).toEqual([]);
    expect(await tables()).toEqual([]);
  });

  it('keeps the rewrite off files', () => {
    const rule = new RegExp(SPA_RULES[0]!.source.slice(2, -2));
    for (const page of ['/', '/notes', '/a.b/c']) expect(rule.test(page), page).toBe(true);
    for (const file of ['/web.js', '/a/b.css', '/x.mjs', '/y.avif']) expect(rule.test(file), file).toBe(false);
  });

  it('changes nothing when the profile cannot be used', async () => {
    set((s) => (s.aws.profiles.home.expired = true));
    await expect(t.deploys.put(app())).rejects.toThrow('signed out');
    expect(await tables()).toEqual([]);
  });
});

describe('a limited AWS account', () => {
  const message = 'This project’s AWS account in Helenite is limited to chosen projects. It reaches only terminals, so Deploy cannot use it, and it will not use another sign-in instead.';

  it('is refused, and no AWS command runs', async () => {
    for (const limited of [true, undefined]) {
      accounts([{ provider: 'aws', limited }]);
      expect(await provider().state()).toEqual({ state: 'refused', message });
      expect(await provider('supabase-aws').state()).toEqual({ state: 'refused', message });
      await expect(t.deploys.check(site())).rejects.toThrow(message);
      await expect(t.deploys.put(app())).rejects.toThrow(message);
    }
    expect(calls()).toEqual([]);
    expect(await tables()).toEqual([]);
    expect(fs.existsSync(path.join(t.root, '.cloud.json.d1abc.zip'))).toBe(false);
  });

  it('is not one that every project has, or another provider’s', async () => {
    accounts([{ provider: 'aws', limited: false }, { provider: 'gcp', limited: true }]);
    expect(await provider().state()).toMatchObject({ state: 'ready' });
  });
});
