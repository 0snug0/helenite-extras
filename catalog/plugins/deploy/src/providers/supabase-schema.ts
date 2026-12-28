// The tables this plugin makes in a Supabase project, and who may use them. They serve every app of the project; each row
// names its app. Read with https://supabase.com/docs/guides/api/securing-your-api in December 2026.
//
//   helenite_deploy.access   who may open an app: no one online can read it, and the schema is not in the Data API
//   public.helenite_apps     an app's name, settings and patterns   listed people, read only
//   public.helenite_notes    listed people, by path, read only
//   public.helenite_store    listed people, read only
//
// Every table has row security, and nothing is granted to `anon`. Writes go through three functions, which check the person
// and the path, stamp who wrote and give a note a new version.
//
// A person counts by their Google identity, which Supabase Auth keeps where nobody can change it, and not by the email or
// the `user_metadata` in the token: a project may let people sign up with any email without checking it.

/** Raised when the text below changes, so an older copy of the plugin never puts older rules back. */
export const RULES_VERSION = 1;
export const MAX_TEXT = 900_000;
const MARK = 'Made by the Deploy plugin of Helenite, rules ';
const TABLES = ['helenite_apps', 'helenite_notes', 'helenite_store'];

/** The start of the messages the plugin tells apart. */
export const SAYS = { moved: 'helenite-moved', newer: 'helenite-newer', taken: 'helenite-taken' } as const;

/** Any value as an SQL expression: as base64, so no text of a note is ever read as SQL. */
export const json = (value: unknown): string => `convert_from(decode('${Buffer.from(JSON.stringify(value)).toString('base64')}', 'base64'), 'utf8')::jsonb`;

/** One statement, so all of it happens or nothing: `body` in plpgsql, with `p` as what it is given. */
export const block = (body: string, p: unknown = {}, more = ''): string => `do $helenite$
declare
  p jsonb := ${json(p)};
  n record;
  ${more}
begin
${body}
end
$helenite$`;

const FUNCTIONS = String.raw`
  -- The lower-case email of the person who signed in with Google, else null. Their only outside identity has to be Google's:
  -- a token says that someone came through an outside sign-in, not through which.
  create or replace function helenite_deploy.person() returns text language sql stable security definer set search_path = '' as $f$
    select case when bool_and(i.provider = 'google' and i.identity_data ->> 'email_verified' = 'true') and count(*) = 1 then lower(min(i.identity_data ->> 'email')) end
    from auth.identities i
    where i.user_id = (select auth.uid()) and i.provider not in ('email', 'phone')
      and coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb) @> '[{"method": "oauth"}]'::jsonb
  $f$;
  -- The apps that person may open.
  create or replace function helenite_deploy.apps() returns setof text language sql stable security definer set search_path = '' as $f$
    select a.app from helenite_deploy.access a where helenite_deploy.person() = any (a.people)
  $f$;
  -- As isNotePath and mayRead in src/paths.ts. The pattern is the app's own, for the whole path.
  create or replace function helenite_deploy.may_read(app_id text, note_path text) returns boolean language sql stable security definer set search_path = '' as $f$
    select length(note_path) <= 700 and note_path ~ '^[^/.][^/]*(/[^/.][^/]*)*$' and note_path ~ '\.md$' and note_path !~ '[\\\r\n]' and note_path !~ '\.creds'
      and exists (select 1 from helenite_deploy.access a where a.app = app_id and note_path ~ ('^(?:' || a.read || ')$'))
  $f$;
  -- As mayWrite: also no file that steers Helenite or an agent.
  create or replace function helenite_deploy.may_write(app_id text, note_path text) returns boolean language sql stable security definer set search_path = '' as $f$
    select length(note_path) <= 700 and note_path ~ '^[^/.][^/]*(/[^/.][^/]*)*$' and note_path ~ '\.md$' and note_path !~ '[\\\r\n]' and note_path !~ '\.creds'
      and note_path !~* '(^|/)(app|claude|agents|gemini|skill)\.md$'
      and exists (select 1 from helenite_deploy.access a where a.app = app_id and note_path ~ ('^(?:' || a.write || ')$'))
  $f$;

  -- Writes one note over the version it names, null for a new one. False: the note is another by now.
  create or replace function public.helenite_write_note(app_id text, note_path text, note_text text, note_version uuid default null) returns boolean
  language plpgsql volatile security definer set search_path = '' as $f$
  declare
    who text := helenite_deploy.person();
  begin
    if who is null or app_id is null or not exists (select 1 from helenite_deploy.apps() a where a = app_id) then
      raise exception 'You are not on the list of people who can open this app.' using errcode = '42501';
    end if;
    if note_path is null or not helenite_deploy.may_write(app_id, note_path) then
      raise exception 'This note is outside what the app may write.' using errcode = '42501';
    end if;
    if note_text is null or octet_length(note_text) > ${MAX_TEXT} then
      raise exception 'A note can be 900 KB.' using errcode = '22023';
    end if;
    -- A path the app may write and not read: what is there cannot be shown, so no version is known.
    if not helenite_deploy.may_read(app_id, note_path) then
      insert into public.helenite_notes as t (app, path, text, author) values (app_id, note_path, note_text, who)
        on conflict (app, path) do update set text = excluded.text, author = excluded.author, version = gen_random_uuid(), changed = now();
      return true;
    end if;
    if note_version is null then
      insert into public.helenite_notes (app, path, text, author) values (app_id, note_path, note_text, who) on conflict (app, path) do nothing;
    else
      update public.helenite_notes t set text = note_text, author = who, version = gen_random_uuid(), changed = now()
        where t.app = app_id and t.path = note_path and t.version = note_version;
    end if;
    return found;
  end
  $f$;
  create or replace function public.helenite_save(app_id text, item text, item_value text) returns void
  language plpgsql volatile security definer set search_path = '' as $f$
  declare
    who text := helenite_deploy.person();
  begin
    if who is null or app_id is null or not exists (select 1 from helenite_deploy.apps() a where a = app_id) then
      raise exception 'You are not on the list of people who can open this app.' using errcode = '42501';
    end if;
    if item is null or item = '' or octet_length(item) > 700 or item_value is null or octet_length(item_value) > ${MAX_TEXT} then
      raise exception 'This is too large to save.' using errcode = '22023';
    end if;
    insert into public.helenite_store (app, name, value, author) values (app_id, item, item_value, who)
      on conflict (app, name) do update set value = excluded.value, author = excluded.author, changed = now();
  end
  $f$;
  create or replace function public.helenite_forget(app_id text, item text) returns void
  language plpgsql volatile security definer set search_path = '' as $f$
  begin
    if app_id is null or not exists (select 1 from helenite_deploy.apps() a where a = app_id) then
      raise exception 'You are not on the list of people who can open this app.' using errcode = '42501';
    end if;
    delete from public.helenite_store t where t.app = app_id and t.name = item;
  end
  $f$;`;

const SIGNATURES = ['public.helenite_write_note(text, text, text, uuid)', 'public.helenite_save(text, text, text)', 'public.helenite_forget(text, text)'];
const HELPERS = ['person()', 'apps()', 'may_read(text, text)', 'may_write(text, text)'].map((f) => `helenite_deploy.${f}`);
const all = TABLES.map((t) => `public.${t}`).join(', ');

/** Refuses things of the same name that this plugin did not make, and rules of a newer version. */
const OURS = `
  select obj_description(oid, 'pg_namespace') as mark into n from pg_namespace where nspname = 'helenite_deploy';
  if found and coalesce(n.mark, '') !~ '^${MARK}[0-9]+$' or not found and (${TABLES.map((t) => `to_regclass('public.${t}') is not null`).join(' or ')}) then
    raise exception '${SAYS.taken}';
  end if;`;

/** Makes the tables, or puts the rules back as they are here. */
export const SETUP = block(`${OURS}
  if found and substring(n.mark from '[0-9]+$')::int > ${RULES_VERSION} then
    raise exception '${SAYS.newer}';
  end if;
  create schema if not exists helenite_deploy;
  comment on schema helenite_deploy is '${MARK}${RULES_VERSION}';
  create table if not exists helenite_deploy.access (app text primary key, people text[] not null, read text not null, write text not null);
  create table if not exists public.helenite_apps (app text primary key, name text not null, settings jsonb not null, read text not null, write text not null);
  create table if not exists public.helenite_notes (app text not null, path text not null, text text not null, version uuid not null default gen_random_uuid(), author text not null, changed timestamptz not null default now(), primary key (app, path));
  create table if not exists public.helenite_store (app text not null, name text not null, value text not null, author text not null, changed timestamptz not null default now(), primary key (app, name));
  alter table helenite_deploy.access enable row level security;
${TABLES.map((t) => `  alter table public.${t} enable row level security;`).join('\n')}

  -- What Supabase grants on new tables by default is taken away, before anything is given.
  revoke all on schema helenite_deploy from public, anon, authenticated, service_role;
  revoke all on helenite_deploy.access from public, anon, authenticated, service_role;
  revoke all on ${all} from public, anon, authenticated, service_role;
${FUNCTIONS}
  revoke all on function ${[...HELPERS, ...SIGNATURES].join(', ')} from public, anon, authenticated, service_role;

  grant usage on schema helenite_deploy to authenticated;
  grant execute on function ${['helenite_deploy.apps()', 'helenite_deploy.may_read(text, text)', ...SIGNATURES].join(', ')} to authenticated;
  grant select on ${all} to authenticated;
${TABLES.map((t) => `  drop policy if exists helenite_people on public.${t};`).join('\n')}
  create policy helenite_people on public.helenite_apps for select to authenticated using (app in (select helenite_deploy.apps()));
  create policy helenite_people on public.helenite_notes for select to authenticated using (app in (select helenite_deploy.apps()) and helenite_deploy.may_read(app, path));
  create policy helenite_people on public.helenite_store for select to authenticated using (app in (select helenite_deploy.apps()));
  notify pgrst, 'reload schema';`);

export const setPeople = (app: string, people: string[], access: { read: string; write: string }): string =>
  block(`  insert into helenite_deploy.access (app, people, read, write)
    select p ->> 'app', array(select jsonb_array_elements_text(p -> 'people')), p ->> 'read', p ->> 'write'
    on conflict (app) do update set people = excluded.people, read = excluded.read, write = excluded.write;`, { app, people, ...access });

export const setApp = (app: string, o: { name: string; settings: unknown; read: string; write: string }): string =>
  block(`  insert into public.helenite_apps (app, name, settings, read, write)
    select p ->> 'app', p ->> 'name', p -> 'settings', p ->> 'read', p ->> 'write'
    on conflict (app) do update set name = excluded.name, settings = excluded.settings, read = excluded.read, write = excluded.write;`, { app, ...o });

/** All of the notes, each over the version it names, or none. */
export const putNotes = (app: string, author: string, notes: { path: string; text: string; version: string | null }[]): string =>
  block(`  for n in select * from jsonb_to_recordset(p -> 'notes') as x(path text, text text, version uuid) loop
    if n.version is null then
      insert into public.helenite_notes (app, path, text, author) values (p ->> 'app', n.path, n.text, p ->> 'author') on conflict (app, path) do nothing;
    else
      update public.helenite_notes t set text = n.text, author = p ->> 'author', version = gen_random_uuid(), changed = now()
        where t.app = p ->> 'app' and t.path = n.path and t.version = n.version;
    end if;
    if not found then
      raise exception '${SAYS.moved} %', n.path;
    end if;
  end loop;`, { app, author, notes });

export const removeNote = (app: string, path: string, version: string): string =>
  block(`  delete from public.helenite_notes t where t.app = p ->> 'app' and t.path = p ->> 'path' and t.version = (p ->> 'version')::uuid;
  if not found then
    raise exception '${SAYS.moved} %', p ->> 'path';
  end if;`, { app, path, version });

/** What people online saved since the last try is newer, and stays. */
export const addStore = (app: string, author: string, items: { name: string; value: string }[]): string =>
  block(`  insert into public.helenite_store (app, name, value, author)
    select p ->> 'app', x.name, x.value, p ->> 'author' from jsonb_to_recordset(p -> 'items') as x(name text, value text)
    on conflict (app, name) do nothing;`, { app, author, items });

/** Deletes one app's rows, and the tables with the last app. Nothing happens where this plugin made none. */
export const removeApp = (app: string): string =>
  block(`  if to_regnamespace('helenite_deploy') is null then
    return;
  end if;${OURS}
  delete from public.helenite_notes t where t.app = p ->> 'app';
  delete from public.helenite_store t where t.app = p ->> 'app';
  delete from public.helenite_apps t where t.app = p ->> 'app';
  delete from helenite_deploy.access t where t.app = p ->> 'app';
  if not exists (select 1 from helenite_deploy.access) then
    drop table ${all};
    drop function ${SIGNATURES.join(', ')};
    drop schema helenite_deploy cascade;
    notify pgrst, 'reload schema';
  end if;`, { app });

type Table = 'helenite_notes' | 'helenite_store';
const key = (t: Table) => (t === 'helenite_notes' ? 'path' : 'name');
const size = (t: Table) => (t === 'helenite_notes' ? 'text' : 'value');

/** `[key, bytes]` of every row of an app, by key. */
export const sizes = (t: Table, app: string): string =>
  `select coalesce(jsonb_agg(jsonb_build_array(${key(t)}, octet_length(${size(t)})) order by ${key(t)} collate "C"), '[]')::text as v from public.${t} where app = ${json({ app })} ->> 'app'`;

/** The rows from one key to another, both included. A note says whether the app may read it. */
export const rows = (t: Table, app: string, from: string, to: string): string => {
  const q = json({ app, from, to });
  const more = t === 'helenite_notes' ? ` || jsonb_build_object('readable', helenite_deploy.may_read(t.app, t.path))` : '';
  return `select coalesce(jsonb_agg(to_jsonb(t)${more} order by t.${key(t)} collate "C"), '[]')::text as v from public.${t} t, (select ${q} as q) q where t.app = q ->> 'app' and t.${key(t)} collate "C" between q ->> 'from' and q ->> 'to'`;
};
