// Putting online, whole, against the stand-in for Firebase's tool.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP, cloud, DOCS, make, onlineText, project, PROJECT, request, set, t, write } from './stage';
import { hash } from '../src/local';
import { firebase } from '../src/providers/firebase';
import { settle } from '../src/providers/firebase-tool';
import { APP, cloud, DOCS, make, onlineText, project, PROJECT, request, set, t, write } from './stage';

describe('putting an app online', () => {
  it('checks without changing anything', async () => {
    const c = await t.deploys.check(request());
    expect(c.notes).toEqual(['Chores/Dishes.md']);
    expect(c.files.map((f) => f.path)).toEqual(['view.js']);
    expect(c.costs).toEqual([]);
    expect(project()).toEqual({ databases: [], sites: [], apps: [], docs: {}, google: null });
    expect(cloud().calls.join('\n')).not.toMatch(/:create|^deploy|:delete|mcp firestore_(update|delete)/m);
  });

  it('sends notes only to the database, after the rules, and none in the pages', async () => {
    const o = await t.deploys.put(request());
    const p = project();
    expect(p.sites[0].files).toHaveProperty('index.html');
    const pages = JSON.stringify(p.sites[0]);
    for (const secret of ['SECRET', 'STORED-VALUE', 'HELLO-SETTING', 'Dishes', 'sam@', 'ana@', 'Chores/']) expect(pages).not.toContain(secret);
    expect(onlineText(o, 'Chores/Dishes.md')).toBe('SECRET-DISHES');
    expect(JSON.stringify(p.docs)).not.toContain('DIARY');
    expect(p.docs[`${DOCS}/apps/${o.id}`].fields.people.arrayValue.values).toEqual([{ stringValue: 'sam@x.example' }, { stringValue: 'ana@x.example' }]);
    expect(p.databases[0].rules).toContain('request.auth.token.email_verified');
    const { calls } = cloud();
    const at = (part: string) => calls.findIndex((c: string) => c.includes(part));
    expect(at('--only firestore:rules')).toBeGreaterThan(-1);
    expect(at('--only firestore:rules')).toBeLessThan(at('/notes/'));
    expect(t.deploys.status(o)).toBe('online');
    expect(o.todo?.text).toContain(`${o.id}.web.app`);
    t.domains = [`${o.id}.web.app`];
    await t.deploys.update(o);
    expect(o.todo).toBeUndefined();
    expect(fs.statSync(path.join(t.root, '.helenite/deploy.json')).mode & 0o777).toBe(0o600);
  });

  it('sends no note when the database answers a stranger', async () => {
    t.open = 'answers';
    await expect(t.deploys.put(request())).rejects.toThrow('No notes were sent');
    expect(JSON.stringify(project())).not.toContain('SECRET');
    expect(project().sites).toEqual([]);
    expect(t.deploys.status(t.deploys.state.all()[0]!)).toBe('never');
  });

  it('leaves a database it did not make alone', async () => {
    set((s) => s.projects[PROJECT].databases.push({ name: `projects/${PROJECT}/databases/helenite-apps`, rules: 'theirs' }));
    await expect(t.deploys.put(request())).rejects.toThrow('did not make');
    expect(project().databases[0].rules).toBe('theirs');
    await t.deploys.remove(t.deploys.state.all()[0]!);
    expect(project().databases).toHaveLength(1);
  });

  it('warns when the project bills or already has a database', async () => {
    set((s) => { s.projects[PROJECT].billing = true; s.projects[PROJECT].databases.push({ name: `projects/${PROJECT}/databases/(default)`, freeTier: true }); });
    const { costs } = await t.deploys.check(request());
    expect(costs).toHaveLength(2);
    expect(costs.join(' ')).toMatch(/Billing is on.*one free database/);
  });

  it('makes a new project only when it is put online, and waits until it is ready', async () => {
    settle.ms = 1;
    const r = request({ project: 'helenite-new1', newProject: true });
    await t.deploys.check(r);
    expect(cloud().projects).not.toHaveProperty('helenite-new1');
    await t.deploys.put(r);
    expect(cloud().projects['helenite-new1'].sites).toHaveLength(1);
    expect(cloud().calls.filter((c: string) => c.startsWith('deploy --only firestore:rules'))).toHaveLength(3);
  });

  it.each(['deploy firestore:rules', 'firestore_update_document', '/config/', '/notes/', '/store/', 'apps:create', 'deploy auth', 'hosting:sites:create', 'deploy hosting'])('finishes on a second try after %s fails', async (fail) => {
    set((s) => (s.fail = fail));
    await expect(t.deploys.put(request())).rejects.toThrow('failed on purpose');
    t.deploys = make(); // Helenite was started again
    const o = t.deploys.state.all()[0]!;
    expect([t.deploys.status(o), o.error]).toEqual(['never', expect.stringContaining('failed on purpose')]);
    set((s) => delete s.fail);
    await t.deploys.update(o);
    expect(t.deploys.status(o)).toBe('online');
    expect([project().sites.length, project().databases.length, project().apps.length]).toEqual([1, 1, 1]);
    expect(project().docs[`${DOCS}/apps/${o.id}/store/${hash('seen')}`].fields.value.stringValue).toBe('"STORED-VALUE"');
  });
});

it('puts a site online for anyone, with no database or sign-in', async () => {
  fs.rmSync(path.join(t.root, 'Apps/Chores'), { recursive: true });
  write('Apps/Club/app.md', APP);
  write('Apps/Club/content/site.json', '{}');
  write('Apps/Club/web/index.html', '<p>club');
  const o = await t.deploys.put(request({ people: null }));
  expect(project().sites[0].files).toEqual({ 'index.html': '<p>club' });
  expect([project().databases, project().google, project().apps]).toEqual([[], null, []]);
  await t.deploys.remove(o);
  expect(project().sites).toEqual([]);
});

it('says what to do when the tool is missing, signed out or fails', async () => {
  set((s) => (s.account = null));
  expect(await firebase.state()).toEqual({ state: 'signed-out', message: 'Run firebase login in a terminal.' });
  // Where Firebase's own tool is installed, it would be found and run here.
  if (['/opt/homebrew/bin/firebase', '/usr/local/bin/firebase', '/usr/bin/firebase'].some((p) => fs.existsSync(p))) return;
  Object.assign(process.env, { PATH: t.root, HOME: t.root });
  expect(await firebase.state()).toMatchObject({ state: 'missing' });
});

it('refuses a damaged list rather than showing nothing online', () => {
  write('.helenite/deploy.json', '{ not json');
  expect(make).toThrow('damaged');
});
