// A project with an app and a site, and stand-ins for the Supabase and Netlify tools. The SQL runs in a real Postgres
// inside the test (PGlite), with the roles and sign-in tables Supabase adds; its web API is tested in supabase-stack.test.ts.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest';
import type { Deploys as DeploysType, Request } from '../src/deploys';
import type { Services } from '../src/services';
import { lock } from './cloud-file.mjs';
import { signInStore } from './sign-in-store';

vi.mock('page:supabase.js', () => ({ default: '/* page script */' }));
vi.mock('page:helenite.css', () => ({ default: '/* styles */' }));
const { Deploys } = await import('../src/deploys');
const { supabase } = await import('../src/providers/supabase');
const { aws } = await import('../src/providers/aws');
const { netlify } = await import('../src/providers/netlify');
const { alone, pair } = await import('../src/providers/pair');

export const REF = 'abcdefghijklmnopqrst';
export const t = {} as {
  root: string;
  deploys: DeploysType;
  services: Services;
  db: PGlite;
  google: boolean;
  signUps: boolean;
  /** Addresses in Supabase's Redirect URLs. */
  addresses: string[];
  /** Runs before each SQL text the tool sends. */
  hook: ((sql: string) => Promise<void>) | null;
};
let file: string;
let server: http.Server;
const env = { ...process.env };
export const cloud = () => JSON.parse(fs.readFileSync(file, 'utf8'));
export const set = (change: (s: any) => void) => { const free = lock(file); try { const s = cloud(); change(s); fs.writeFileSync(file, JSON.stringify(s)); } finally { free(); } };
export const write = (p: string, text: string) => { const abs = path.join(t.root, p); fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, text); };
export const read = (p: string) => (fs.existsSync(path.join(t.root, p)) ? fs.readFileSync(path.join(t.root, p), 'utf8') : null);
export const rows = async (sql: string, values: unknown[] = []): Promise<any[]> => (await t.db.query<any>(sql, values)).rows;
export const tables = async () => (await rows("select relname from pg_class where relname like 'helenite%' and relkind = 'r' order by 1")).map((r) => r.relname);
export const note = async (p: string) => (await rows('select * from public.helenite_notes where path = $1', [p]))[0];
export const edit = (p: string, text: string) => rows("update public.helenite_notes set text = $2, version = gen_random_uuid(), author = 'ana@x.example' where path = $1", [p, text]);
/** What the tools did, one line each, without the asking. */
export const changes = () => cloud().calls.filter((c: string) => /db query|create|deploy |delete/i.test(c));

const APP = `---
helenite-app: 1
id: chores
name: Chores
views:
  - { id: main, title: Chores }
vault: { read: ["Chores/**"], write: ["Chores/**"] }
settings:
  greeting: { type: text, default: HELLO-SETTING }
---
`;
export const request = (more: Partial<Request> = {}): Request => ({ source: t.deploys.sources().find((s) => s.kind === 'app')!, provider: 'supabase-netlify', account: 'Sam@x.example', project: REF, newProject: false, people: ['sam@x.example', 'ana@x.example'], ...more });

/** A stranger's request to the project, as Supabase would answer it. */
async function answer(url: URL): Promise<{ status: number; location: string | null; text: string }> {
  const say = (status: number, body: unknown, location: string | null = null) => ({ status, location, text: JSON.stringify(body) });
  if (url.pathname === '/auth/v1/settings') return say(200, { external: { google: t.google }, disable_signup: !t.signUps });
  if (url.pathname === '/auth/v1/verify') {
    const to = url.searchParams.get('redirect_to')!;
    return say(303, '', `${t.addresses.includes(to) ? to : 'http://localhost:3000/'}#error=access_denied`);
  }
  const table = url.pathname.replace('/rest/v1/', '');
  try {
    return say(200, await t.db.transaction(async (tx) => (await tx.exec('set local role anon'), (await tx.query(`select * from public.${table} limit 1`)).rows)));
  } catch (e) {
    const { code } = e as { code: string };
    return say(code === '42501' ? 401 : 404, { code: code === '42P01' ? 'PGRST205' : code });
  }
}

beforeAll(async () => {
  t.db = await PGlite.create();
  // As a Supabase project from before October 2026 has it: everything new in `public` is given to everyone.
  await t.db.exec(`create role anon; create role authenticated; create role service_role;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    create schema auth; create table auth.identities (user_id uuid, provider text, identity_data jsonb);
    create function auth.uid() returns uuid language sql stable as 'select null::uuid'; create function auth.jwt() returns jsonb language sql stable as 'select null::jsonb';`);
  server = http.createServer((req, res) => {
    // Stands in for the address AWS gives to upload a zip to.
    if (req.method === 'PUT') {
      const parts: Buffer[] = [];
      req.on('data', (d) => parts.push(d)).on('end', () => (fs.writeFileSync(`${file}.${req.url!.slice(1)}.zip`, Buffer.concat(parts)), res.end()));
      return;
    }
    let sql = '';
    req.on('data', (d) => (sql += d)).on('end', async () => {
      try {
        await t.hook?.(sql);
        res.end(JSON.stringify((await t.db.query(sql)).rows));
      } catch (e) {
        res.writeHead(400).end((e as Error).message);
      }
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
});
afterAll(async () => {
  server.close();
  await t.db.close();
});

beforeEach(async () => {
  await t.db.exec('drop table if exists public.helenite_apps, public.helenite_notes, public.helenite_store cascade; drop schema if exists helenite_deploy cascade; drop function if exists public.helenite_write_note, public.helenite_save, public.helenite_forget;');
  t.root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-')));
  const bin = path.join(t.root, '.bin');
  fs.mkdirSync(bin);
  for (const tool of ['supabase', 'netlify', 'aws']) fs.symlinkSync(fileURLToPath(new URL(`./fake-${tool}.mjs`, import.meta.url)), path.join(bin, tool));
  file = path.join(t.root, '.cloud.json');
  fs.writeFileSync(file, JSON.stringify({
    version: '3.8.0', supabase: 'Sam@x.example', netlify: 'sam@netlify.example', calls: [], orgs: [{ id: 'org', name: 'Rivera' }], projects: [{ id: REF, ref: REF, name: 'rivera-home', status: 'ACTIVE_HEALTHY' }],
    teams: [{ slug: 'rivera', name: 'Rivera', type_name: 'Free' }], sites: [],
    aws: { profiles: { home: { account: '111122223333', region: 'eu-west-1' }, work: { account: '999988887777' } }, apps: [] },
  }));
  const port = (server.address() as AddressInfo).port;
  Object.assign(process.env, { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, FAKE_CLOUD: file, FAKE_POSTGRES: `http://127.0.0.1:${port}`, FAKE_UPLOAD: `http://127.0.0.1:${port}`, AWS_ACCESS_KEY_ID: 'someone-elses', AWS_PROFILE: 'work', AWS_REGION: 'ap-south-1', AWS_ENDPOINT_URL_AMPLIFY: 'http://elsewhere', SUPABASE_ACCESS_TOKEN: 'someone-elses', NETLIFY_AUTH_TOKEN: 'someone-elses' });
  Object.assign(t, { google: true, signUps: true, addresses: [], hook: null });
  t.services = {
    sleep: async () => {},
    accounts: { list: async () => null, call: async () => { throw new Error('no accounts'); } },
    post: async () => { throw new Error('unexpected'); },
    ask: (url) => {
      set((s) => s.calls.push(`stranger asks ${new URL(url).pathname}`));
      return answer(new URL(url));
    },
  };
  write('Apps/Chores/app.md', APP);
  write('Apps/Chores/view.js', 'export default () => {}; // code');
  write('Chores/Dishes.md', 'SECRET-DISHES');
  write('Private/Diary.md', 'SECRET-DIARY');
  write('.helenite/apps/chores/store.json', '{"seen":"STORED-VALUE"}');
  t.deploys = new Deploys({ root: t.root, configDir: '.helenite', providers: [pair(supabase(t.services), netlify), pair(supabase(t.services), aws(t.services)), alone(netlify), alone(aws(t.services))], icons: () => ({}), flush: async () => {}, changed: () => {}, signIn: signInStore() });
});
afterEach(() => {
  process.env = { ...env };
});
