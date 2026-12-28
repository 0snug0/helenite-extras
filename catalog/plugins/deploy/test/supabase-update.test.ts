// Updates and Remove on Supabase and Netlify, and a site on Netlify alone. As supabase.test.ts.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { cloud, note, edit, read, request, rows, set, t, tables, write } from './supabase-stage';

describe('an app that is online there', () => {
  it('brings changes back, sends new ones, and skips pages that did not change', async () => {
    const o = await t.deploys.put(request());
    await edit('Chores/Dishes.md', 'from ana');
    write('Chores/New.md', "it's $helenite$ new");
    await t.deploys.update(o);
    expect(read('Chores/Dishes.md')).toBe('from ana');
    expect((await note('Chores/New.md')).text).toBe("it's $helenite$ new");
    expect(cloud().deploys).toBe(1);
    write('Apps/Chores/view.js', 'export default () => {}; // two');
    await t.deploys.update(o);
    expect(cloud().deploys).toBe(2);
    // Someone put other pages there: they are sent again.
    set((s) => (s.sites[0].deploy = 'theirs'));
    await t.deploys.update(o);
    expect(cloud().deploys).toBe(3);
    fs.rmSync(path.join(t.root, 'Chores/New.md'));
    await t.deploys.update(o);
    expect(await note('Chores/New.md')).toBeUndefined();
  });

  it('sends many notes in few turns, also large ones', async () => {
    for (let i = 0; i < 230; i++) write(`Chores/n${i}.md`, `note ${i}`);
    for (let i = 0; i < 3; i++) write(`Chores/big${i}.md`, 'é'.repeat(300_000));
    const o = await t.deploys.put(request());
    expect(await rows('select count(*)::int as n from public.helenite_notes')).toEqual([{ n: 234 }]);
    expect(cloud().calls.filter((c: string) => c.startsWith('supabase db')).length).toBeLessThan(16);
    await edit('Chores/big1.md', 'small');
    await t.deploys.bringBack(o);
    expect(read('Chores/big1.md')).toBe('small');
    expect(read('Chores/big2.md')).toHaveLength(300_000);
    write('Chores/n1.md', 'nul \0');
    await expect(t.deploys.update(o)).rejects.toThrow('Chores/n1.md has a character');
  });

  it('works only as who put it online, on both', async () => {
    const o = await t.deploys.put(request());
    set((s) => (s.netlify = 'other@x.example'));
    write('Apps/Chores/view.js', 'export default () => {}; // two');
    await expect(t.deploys.update(o)).rejects.toThrow('put online as sam@netlify.example');
    set((s) => (s.supabase = 'other@x.example'));
    await expect(t.deploys.bringBack(o)).rejects.toThrow('put online as Sam@x.example');
    await expect(t.deploys.remove(o)).rejects.toThrow('put online as Sam@x.example');
    expect(cloud().sites).toHaveLength(1);
  });

  it('removes only what it made, and the tables with the last app', async () => {
    set((s) => s.sites.push({ id: 'theirs', name: 'their-shop' }));
    await t.db.exec('create table if not exists public.their_table (a int)');
    const o = await t.deploys.put(request());
    const two = await t.deploys.put(request());
    await edit('Chores/Dishes.md', 'last words');
    await t.deploys.remove(o);
    expect(read('Chores/Dishes.md')).toBe('last words');
    expect(await rows('select distinct app from public.helenite_notes')).toEqual([{ app: two.id }]);
    expect(await tables()).toHaveLength(3);
    await t.deploys.remove(two);
    expect(await tables()).toEqual([]);
    expect(await rows("select nspname from pg_namespace where nspname = 'helenite_deploy'")).toEqual([]);
    expect(await rows('select * from public.their_table')).toEqual([]);
    expect(cloud().sites.map((x: any) => x.name)).toEqual(['their-shop']);
    expect(t.deploys.state.all()).toEqual([]);
  });

  it.each(['deleteSite', 'db query'])('finishes removing after %s failed', async (fail) => {
    const o = await t.deploys.put(request());
    if (fail === 'deleteSite') set((s) => (s.fail = fail));
    else t.hook = async (sql) => { if (sql.includes('drop schema helenite_deploy')) throw new Error('busy'); };
    await expect(t.deploys.remove(o)).rejects.toThrow();
    expect(t.deploys.status(o)).toBe('removing');
    set((s) => delete s.fail);
    t.hook = null;
    await t.deploys.remove(o);
    expect([await tables(), cloud().sites]).toEqual([[], []]);
  });

  it('uses the site a stopped try made', async () => {
    set((s) => (s.fail = 'deploy'));
    await expect(t.deploys.put(request())).rejects.toThrow('Uploading failed.');
    const o = t.deploys.state.all()[0]!;
    delete o.made.site;
    set((s) => delete s.fail);
    await t.deploys.update(o);
    expect(cloud().sites).toHaveLength(1);
    expect(t.deploys.status(o)).toBe('online');
  });
});

describe('a site on Netlify', () => {
  it('goes online and away without Supabase', async () => {
    write('Apps/Club/app.md', '---\nhelenite-app: 1\nid: club\nname: Club\n---\n');
    write('Apps/Club/content/site.json', '{}');
    write('Apps/Club/web/index.html', '<h1>Club');
    const r = request({ source: t.deploys.sources().find((s) => s.kind === 'site')!, provider: 'netlify', account: 'sam@netlify.example', project: 'rivera', people: null });
    set((s) => (s.supabase = null));
    expect((await t.deploys.check(r)).creates).toEqual(['A site on Netlify']);
    const o = await t.deploys.put(r);
    expect(cloud().sites[0].files).toEqual({ 'index.html': '<h1>Club', _headers: '/*\n  X-Content-Type-Options: nosniff\n' });
    await t.deploys.update(o);
    expect(cloud().deploys).toBe(1);
    await t.deploys.remove(o);
    expect(cloud().sites).toEqual([]);
    expect(cloud().calls.filter((c: string) => c.startsWith('supabase'))).toEqual([]);
  });
});
