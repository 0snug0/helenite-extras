// The tables' rules in Supabase's own local stack, asked over its web API by the same code the web page runs.
// Run with: pnpm test:supabase
import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { patternSource } from '../src/paths';
import * as rules from '../src/providers/supabase-schema';
import { supabaseDb } from '../src/web/supabase-db';

const { STACK_URL: URL_, STACK_KEY: KEY, STACK_SECRET: SECRET, STACK_DB: DB, STACK_CLI: CLI, STACK_DIR: DIR } = process.env;

/** As this plugin writes: with the same tool, as the project's owner. */
function sql(text: string): any[] {
  const file = path.join(DIR!, 'query.sql');
  fs.writeFileSync(file, text);
  try {
    const out = execFileSync(CLI!, ['db', 'query', `--remote=${DB}`, '--file', file, '--yes', '--agent', 'no', '--output-format', 'json'], { cwd: DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return out.trim().startsWith('[') ? JSON.parse(out) : [];
  } catch (e) {
    throw new Error((e as { stdout: string }).stdout);
  }
}

/** Several statements in one call of the tool, which takes a second each. */
const sqls = (all: string[]) => sql(rules.block('  for n in select jsonb_array_elements_text(p) as q loop\n    execute n.q;\n  end loop;', all));

const b64 = (v: unknown) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
function token(sub: string, more: Record<string, unknown> = {}): string {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', aud: 'authenticated', iat: now, exp: now + 3600, amr: [{ method: 'oauth', timestamp: now }], ...more })}`;
  return `${body}.${createHmac('sha256', SECRET!).update(body).digest('base64url')}`;
}

/** Everyone who tries, made in one go: a user with the identities Supabase Auth would keep for them. */
interface Identity { provider: string; email?: string; email_verified?: boolean | string }
const people: Record<string, { id: string; identities: Identity[] }> = Object.fromEntries(Object.entries({
  ana: [{ provider: 'google', email: 'Ana@x.example', email_verified: true }],
  bo: [{ provider: 'google', email: 'bo@x.example', email_verified: true }],
  eve: [{ provider: 'google', email: 'eve@x.example', email_verified: true }],
  unverified: [{ provider: 'google', email: 'ana@x.example', email_verified: false }],
  unsaid: [{ provider: 'google', email: 'ana@x.example' }],
  password: [{ provider: 'email', email: 'ana@x.example', email_verified: true }],
  github: [{ provider: 'github', email: 'ana@x.example', email_verified: true }],
  both: [{ provider: 'google', email: 'ana@x.example', email_verified: true }, { provider: 'github', email: 'eve@x.example', email_verified: true }],
  nomail: [{ provider: 'google', email_verified: true }],
  nobody: [],
} as Record<string, Identity[]>).map(([name, identities]) => [name, { id: randomUUID(), identities }]));

const CHORES = { read: patternSource(['Chores/**']), write: patternSource(['Chores/**', 'Inbox/*.md']) };
const TRIPS = { read: patternSource(['Trips/**']), write: patternSource(['Trips/**']) };
const as = (who: string, more?: Record<string, unknown>, app = 'chores') => supabaseDb({ url: URL_!, key: KEY!, app, token: async () => token(people[who]!.id, more) });
/** A bare request to the web API; `auth` null is someone who has not signed in. */
const raw = async (what: string, auth: string | null, init: RequestInit = {}) => {
  const res = await fetch(`${URL_}/rest/v1/${what}`, { ...init, headers: { apikey: KEY!, 'content-type': 'application/json', ...(auth ? { authorization: `Bearer ${auth}` } : {}), ...(init.headers as Record<string, string>) } });
  return { status: res.status, body: await res.json().catch(() => null) };
};
const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: 'denied' });

describe.skipIf(!URL_)('Supabase rules', () => {
  beforeAll(async () => {
    sql(rules.block(`  insert into auth.users (id, aud, role, email, raw_user_meta_data)
      select (u ->> 'id')::uuid, 'authenticated', 'authenticated', (u ->> 'id') || '@id.example', '{"email": "ana@x.example", "email_verified": true}' from jsonb_array_elements(p) u;
    insert into auth.identities (id, provider_id, user_id, provider, identity_data, created_at, updated_at)
      select gen_random_uuid(), gen_random_uuid()::text, (u ->> 'id')::uuid, i ->> 'provider', i - 'provider', now(), now() from jsonb_array_elements(p) u, jsonb_array_elements(u -> 'identities') i;`, Object.values(people)));
    sql(rules.SETUP);
    for (let tries = 0; (await raw('helenite_store?limit=1', null)).body?.code !== '42501'; tries++) {
      if (tries > 30) throw new Error('The tables do not show up in the web API.');
      await new Promise((r) => setTimeout(r, 500));
    }
  }, 120_000);
  beforeEach(() => {
    sqls([
      ...['public.helenite_notes', 'public.helenite_store', 'public.helenite_apps', 'helenite_deploy.access'].map((x) => `delete from ${x}`),
      ...([['chores', ['ana@x.example'], CHORES], ['trips', ['bo@x.example'], TRIPS]] as const).flatMap(([app, who, access]) => [rules.setPeople(app, [...who], access), rules.setApp(app, { name: app, settings: { hi: 1 }, ...access })]),
      rules.putNotes('chores', 'sam@x.example', [{ path: 'Chores/Dishes.md', text: "dishes $helenite$ '; drop table x; --", version: null }, { path: 'Inbox/Hidden.md', text: 'hidden', version: null }]),
      rules.putNotes('trips', 'sam@x.example', [{ path: 'Trips/Rome.md', text: 'rome', version: null }]),
    ]);
  }, 60_000);

  it('lets a listed person read and write', async () => {
    const db = as('ana');
    expect(await db.config()).toEqual({ name: 'chores', settings: { hi: 1 }, ...CHORES });
    expect((await db.notes()).map((n) => [n.path, n.text])).toEqual([['Chores/Dishes.md', "dishes $helenite$ '; drop table x; --"]]);
    await db.change('Chores/Dishes.md', (t) => `${t!.slice(0, 6)}, done`);
    await db.change('Chores/New & old/Mop+1.md', () => 'mop');
    await db.change('Inbox/Idea.md', () => 'idea');
    expect((await db.notes()).map((n) => n.text).sort()).toEqual(['dishes, done', 'mop']);
    await db.change('Chores/New & old/Mop+1.md', (t) => `${t}!`);
    await db.store('a/b', { n: 1 });
    await db.store('a/b', { n: 2 });
    expect(await db.stored()).toEqual({ 'a/b': { n: 2 } });
    await db.unstore('a/b');
    expect(await db.stored()).toEqual({});
    const kept = JSON.parse(sql(rules.rows('helenite_notes', 'chores', 'A', 'z'))[0].v);
    expect(kept.map((n: any) => [n.path, n.author, n.readable])).toEqual([
      ['Chores/Dishes.md', 'ana@x.example', true], ['Chores/New & old/Mop+1.md', 'ana@x.example', true], ['Inbox/Hidden.md', 'sam@x.example', false], ['Inbox/Idea.md', 'ana@x.example', false],
    ]);
  });

  it('keeps the change of someone else that came in between', async () => {
    const db = as('ana');
    let first = true;
    await db.change('Chores/Dishes.md', async (t) => {
      if (first) (first = false), await as('ana').change('Chores/Dishes.md', () => 'theirs');
      return `${t} mine`;
    });
    expect((await db.notes())[0]!.text).toBe('theirs mine');
  });

  it('reads more notes than one answer holds', async () => {
    sql(rules.putNotes('chores', 'sam@x.example', Array.from({ length: 250 }, (_, i) => ({ path: `Chores/${i % 2 ? 'é' : 'E'} ${i}.md`, text: String(i), version: null }))));
    expect(new Set((await as('ana').notes()).map((n) => n.path)).size).toBe(251);
  });

  const strangers: [string, () => ReturnType<typeof as>][] = [
    ['an unlisted email', () => as('eve')],
    ['someone listed for another app', () => as('bo')],
    ['an unverified email', () => as('unverified')],
    ['an email Google said nothing about', () => as('unsaid')],
    ['a listed email from a password sign-in', () => as('password', { amr: [{ method: 'password', timestamp: 1 }] })],
    ['a listed email from a password sign-in that says otherwise', () => as('password')],
    ['a listed email from another service', () => as('github')],
    ['an account that another service opens too', () => as('both')],
    ['a Google account that signed in with a password', () => as('ana', { amr: [{ method: 'password', timestamp: 1 }] })],
    ['a sign-in with no email', () => as('nomail')],
    ['an account with only a claim of its own', () => as('nobody', { email: 'ana@x.example', user_metadata: { email: 'ana@x.example', email_verified: true } })],
  ];
  it.each(strangers)('refuses %s everywhere', async (_who, make) => {
    const db = make();
    await denied(db.config());
    expect(await db.notes()).toEqual([]);
    expect(await db.stored()).toEqual({});
    await denied(db.store('k', 1));
    await denied(db.unstore('k'));
    // `change` asks for the config first, so the function is also called straight.
    await denied(db.change('Chores/Dishes.md', () => 'x'));
  });

  it('refuses the write function itself to an unlisted person', async () => {
    const got = await raw('rpc/helenite_write_note', token(people.eve!.id), { method: 'POST', body: JSON.stringify({ app_id: 'chores', note_path: 'Chores/Dishes.md', note_text: 'x' }) });
    expect(got).toMatchObject({ status: 403, body: { code: '42501' } });
  });

  it('refuses a signed-out visitor everything', async () => {
    const post = (body: unknown) => ({ method: 'POST', body: JSON.stringify(body) });
    const tries: [string, RequestInit?][] = [
      ...['helenite_apps', 'helenite_notes', 'helenite_store'].flatMap((t): [string, RequestInit?][] => [[`${t}?select=*`], [t, post({ app: 'chores' })], [`${t}?app=eq.chores`, { method: 'DELETE' }], [`${t}?app=eq.chores`, { method: 'PATCH', body: '{"app":"x"}' }]]),
      ['rpc/helenite_write_note', post({ app_id: 'chores', note_path: 'Chores/a.md', note_text: 'x' })],
      ['rpc/helenite_save', post({ app_id: 'chores', item: 'a', item_value: '1' })],
      ['rpc/helenite_forget', post({ app_id: 'chores', item: 'a' })],
    ];
    for (const [what, init] of tries) expect([what, (await raw(what, null, init))]).toMatchObject([what, { status: 401, body: { code: '42501' } }]);
  });

  it('refuses a listed person every way around the functions', async () => {
    const ana = token(people.ana!.id);
    for (const t of ['helenite_apps', 'helenite_notes', 'helenite_store']) {
      for (const init of [{ method: 'POST', body: '{"app":"chores"}' }, { method: 'DELETE' }, { method: 'PATCH', body: '{"app":"x"}' }]) expect((await raw(`${t}?app=eq.chores`, ana, init)).body.code).toBe('42501');
    }
    expect((await raw('access?select=*', ana, { headers: { 'accept-profile': 'helenite_deploy' } })).status).toBe(406);
    for (const f of ['person', 'apps', 'may_read']) expect((await raw(`rpc/${f}`, ana, { method: 'POST', body: '{}', headers: { 'content-profile': 'helenite_deploy' } })).status).toBe(406);
    expect((await raw('helenite_notes?select=app', ana)).body).toEqual([{ app: 'chores' }]);
  });

  it.each([
    'Private/Diary.md', 'Trips/Rome.md', 'Chores/.hidden/a.md', 'Chores/../Private/a.md', 'Chores//a.md', '/Chores/a.md', 'Chores/a.txt', 'Chores/a.md\n', 'x\nChores/a.md', 'Chores/a\\b.md', 'Chores/k.creds.md',
    'Chores/CLAUDE.md', 'Chores/app.md', 'Chores/Skill.md', 'Inbox/deep/a.md', `Chores/${'a'.repeat(700)}.md`, '',
  ])('refuses to write %j', async (p) => {
    const got = await raw('rpc/helenite_write_note', token(people.ana!.id), { method: 'POST', body: JSON.stringify({ app_id: 'chores', note_path: p, note_text: 'x' }) });
    expect(got).toMatchObject({ status: 403, body: { code: '42501' } });
  });

  it('refuses what is too large', async () => {
    await expect(as('ana').change('Chores/Big.md', () => 'x'.repeat(rules.MAX_TEXT + 1))).rejects.toThrow('900 KB');
    await expect(as('ana').store('big', 'x'.repeat(rules.MAX_TEXT))).rejects.toThrow('too large');
  });

  it('shuts a person out at once', async () => {
    const db = as('ana');
    await db.config();
    sql(rules.setPeople('chores', [], CHORES));
    expect(await db.notes()).toEqual([]);
    await denied(db.change('Chores/Dishes.md', () => 'x'));
  });

  it('sends all notes or none, and never over another version', () => {
    const [now] = JSON.parse(sql(rules.rows('helenite_notes', 'chores', 'Chores/', 'Chores/z'))[0].v);
    expect(() => sql(rules.putNotes('chores', 's', [{ path: 'Chores/New.md', text: 'n', version: null }, { path: now.path, text: 'x', version: randomUUID() }]))).toThrow(rules.SAYS.moved);
    expect(() => sql(rules.putNotes('chores', 's', [{ path: now.path, text: 'x', version: null }]))).toThrow(rules.SAYS.moved);
    expect(() => sql(rules.removeNote('chores', now.path, randomUUID()))).toThrow(rules.SAYS.moved);
    expect(JSON.parse(sql(rules.sizes('helenite_notes', 'chores'))[0].v)).toHaveLength(2);
    sql(rules.putNotes('chores', 's', [{ path: now.path, text: 'x', version: now.version }]));
  });

  it('says which addresses people may come back to', async () => {
    const back = (to: string) => fetch(`${URL_}/auth/v1/verify?type=signup&token=none&redirect_to=${encodeURIComponent(to)}`, { headers: { apikey: KEY! }, redirect: 'manual' }).then((r) => new URL(r.headers.get('location')!).origin);
    expect(await back('https://good.netlify.app/')).toBe('https://good.netlify.app');
    expect(await back('https://other.netlify.app/')).toBe('http://localhost:3000');
  });

  it('puts its rules back, and takes everything away with the last app', async () => {
    sql('grant all on public.helenite_notes to anon');
    sql('alter table public.helenite_notes disable row level security');
    expect((await raw('helenite_notes?select=path', null)).body).toHaveLength(3);
    sql(rules.SETUP);
    expect((await raw('helenite_notes?select=path', null)).body.code).toBe('42501');
    sql(`comment on schema helenite_deploy is 'Made by the Deploy plugin of Helenite, rules 99'`);
    expect(() => sql(rules.SETUP)).toThrow(rules.SAYS.newer);
    sql(rules.removeApp('chores'));
    expect((await as('bo', {}, 'trips').notes()).map((n) => n.path)).toEqual(['Trips/Rome.md']);
    sql(rules.removeApp('trips'));
    const left = `select (select count(*) from pg_class where relname like 'helenite%')::int + (select count(*) from pg_proc where proname like 'helenite%')::int + (select count(*) from pg_namespace where nspname like 'helenite%')::int as n`;
    expect(sql(left)).toEqual([{ n: 0 }]);
    sql(rules.removeApp('trips'));
    sql('create table public.helenite_notes (mine int)');
    expect(() => sql(rules.SETUP)).toThrow(rules.SAYS.taken);
    sql(rules.removeApp('trips'));
    expect(sql('select mine from public.helenite_notes')).toEqual([]);
    sql('drop table public.helenite_notes');
  }, 60_000);
});
