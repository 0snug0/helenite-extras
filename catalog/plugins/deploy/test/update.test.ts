// Updates and who can open it, whole, against the stand-in for Firebase's tool.
import { beforeEach, describe, expect, it } from 'vitest';
import { firebase } from '../src/providers/firebase';
import type { Online } from '../src/providers/types';
import { APP, DOCS, editOnline, onlineText, project, read, request, set, t, write } from './stage';

describe('an app that is online', () => {
  let o: Online;
  beforeEach(async () => { o = await t.deploys.put(request()); });

  it('shows what changed here, and sends it', async () => {
    write('Chores/Mop.md', 'mop');
    expect(t.deploys.status(o)).toBe('changed');
    await t.deploys.update(o);
    expect([t.deploys.status(o), onlineText(o, 'Chores/Mop.md')]).toEqual(['online', 'mop']);
    write('Apps/Chores/view.js', 'new code');
    expect(t.deploys.status(o)).toBe('changed');
  });

  it('keeps the old version online, and says so, when an update fails', async () => {
    write('Apps/Chores/view.js', 'new code');
    set((s) => (s.fail = 'deploy hosting'));
    await expect(t.deploys.update(o)).rejects.toThrow('failed on purpose');
    expect(t.deploys.status(o)).toBe('failed');
    expect(project().sites[0].files['view.js']).toContain('// code');
  });

  it('brings online edits back before it sends', async () => {
    editOnline(o, 'Chores/Dishes.md', 'theirs');
    editOnline(o, 'Chores/New.md', 'new');
    write('Chores/Dishes.md', 'mine');
    const got = await t.deploys.update(o);
    expect(got.written).toEqual(['Chores/New.md']);
    expect(read(got.beside[0]!.saved)).toBe('theirs');
    expect([read('Chores/Dishes.md'), onlineText(o, 'Chores/Dishes.md')]).toEqual(['mine', 'mine']);
  });

  it('brings a note back that the app may no longer write after the update', async () => {
    editOnline(o, 'Chores/Dishes.md', 'theirs');
    write('Apps/Chores/app.md', APP.replaceAll('Chores/**', 'Other/**'));
    write('Other/a.md', 'a');
    await t.deploys.update(o);
    expect(read('Chores/Dishes.md')).toBe('theirs');
    expect([onlineText(o, 'Chores/Dishes.md'), onlineText(o, 'Other/a.md')]).toEqual([undefined, 'a']);
  });

  it('does not write where people online may not', async () => {
    editOnline(o, 'Private/Diary.md', 'forged');
    editOnline(o, '../out.md', 'forged');
    const got = await t.deploys.bringBack(o);
    expect(got.failed.map((f) => f.path).sort()).toEqual(['../out.md', 'Private/Diary.md']);
    expect(read('Private/Diary.md')).toBe('SECRET-DIARY');
  });

  it('changes who can open it and nothing else', async () => {
    const before = project();
    await t.deploys.setPeople(o, ['sam@x.example']);
    const after = project();
    expect(after.docs[`${DOCS}/apps/${o.id}`].fields.people.arrayValue.values).toEqual([{ stringValue: 'sam@x.example' }]);
    expect([after.sites, after.databases]).toEqual([before.sites, before.databases]);
  });

  it('refuses another sign-in than the one it was put online with', async () => {
    set((s) => (s.account = 'other@x.example'));
    await expect(t.deploys.update(o)).rejects.toThrow('login:use Sam@x.example');
    set((s) => (s.account = null));
    await expect(t.deploys.update(o)).rejects.toThrow('firebase login');
  });
});
