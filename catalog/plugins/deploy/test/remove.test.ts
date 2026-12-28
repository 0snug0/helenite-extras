// Taking offline, whole, against the stand-in for Firebase's tool.
import { beforeEach, describe, expect, it } from 'vitest';
import { hash } from '../src/local';
import type { Online } from '../src/providers/types';
import { DOCS, editOnline, make, onlineText, project, PROJECT, read, request, set, t } from './stage';

describe('taking an app offline', () => {
  let o: Online;
  beforeEach(async () => { o = await t.deploys.put(request()); });

  it('removes only what it made, after bringing notes back', async () => {
    set((s) => { const p = s.projects[PROJECT]; p.sites.push({ name: `projects/${PROJECT}/sites/theirs` }); p.databases.push({ name: `projects/${PROJECT}/databases/(default)` }); });
    editOnline(o, 'Chores/Dishes.md', 'last words');
    await t.deploys.remove(o);
    expect(read('Chores/Dishes.md')).toBe('last words');
    expect(project().sites.map((s: any) => s.name)).toEqual([`projects/${PROJECT}/sites/theirs`]);
    expect(project().databases.map((d: any) => d.name)).toEqual([`projects/${PROJECT}/databases/(default)`]);
    expect(t.deploys.state.all()).toEqual([]);
  });

  it('keeps the database while another app uses it', async () => {
    const two = await t.deploys.put(request());
    await t.deploys.remove(o);
    expect(onlineText(two, 'Chores/Dishes.md')).toBe('SECRET-DISHES');
    expect(project().databases).toHaveLength(1);
    expect(Object.keys(project().docs).filter((k) => k.includes(o.id))).toEqual([]);
  });

  it('deletes nothing when a note cannot be brought back', async () => {
    editOnline(o, 'Private/x.md', 'only here');
    const before = project();
    await expect(t.deploys.remove(o)).rejects.toThrow('Nothing was deleted');
    expect(project().sites).toEqual(before.sites);
    expect(project().docs[`${DOCS}/apps/${o.id}`].fields).toEqual(before.docs[`${DOCS}/apps/${o.id}`].fields);
    expect(onlineText(o, 'Private/x.md')).toBe('only here');
    expect(t.deploys.status(o)).toBe('online');
  });

  it.each(['hosting:sites:delete', 'firestore_delete_document', 'firestore:databases:delete'])('finishes removing after %s failed', async (fail) => {
    set((s) => (s.fail = fail));
    await expect(t.deploys.remove(o)).rejects.toThrow('on purpose');
    t.deploys = make();
    const again = t.deploys.state.all()[0]!;
    expect(t.deploys.status(again)).toBe('removing');
    await expect(t.deploys.update(again)).rejects.toThrow('being removed');
    set((s) => delete s.fail);
    await t.deploys.remove(again);
    expect([project().sites, project().databases, project().docs, t.deploys.state.all()]).toEqual([[], [], {}, []]);
  });

  it('keeps data that was saved online', async () => {
    set((s) => (s.projects[PROJECT].docs[`${DOCS}/apps/${o.id}/store/${hash('seen')}`].fields.value.stringValue = '"newer"'));
    const { data } = await t.deploys.remove(o);
    expect(JSON.parse(read(data!)!)).toEqual({ seen: 'newer' });
  });
});
