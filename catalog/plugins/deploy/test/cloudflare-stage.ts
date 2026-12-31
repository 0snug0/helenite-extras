// A project with one app and a stand-in for a Cloudflare account: Wrangler (fake-wrangler.mjs) and the web API, over the
// account type's own code, so what it lets through is tested too.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, vi } from 'vitest';
import type { Deploys as DeploysType, Request } from '../src/deploys';
import type { Services } from '../src/services';
import { openDb, rows, type Db } from './sqlite';
import { signInStore } from './sign-in-store';

vi.mock('obsidian', () => ({ Plugin: class {} }));
vi.mock('helenite', () => ({ ui: {} }));
vi.mock('page:firebase.js', () => ({ default: '' }));
vi.mock('page:cloudflare.js', () => ({ default: '/* page script */' }));
vi.mock('page:cloudflare-worker.js', () => ({ default: '/* worker */' }));
vi.mock('page:helenite.css', () => ({ default: '/* styles */' }));
const { Deploys } = await import('../src/deploys');
const { cloudflare } = await import('../src/providers/cloudflare');
const { methods } = await import('../src/accounts');

export const ACCOUNT = 'a'.repeat(32);
export const TEAM = 'rivera.cloudflareaccess.com';
export const ZONE = 'f'.repeat(32);

export const t = {} as {
  root: string;
  deploys: DeploysType;
  services: Services;
  dbs: Map<string, { name: string; db: Db }>;
  apps: Map<string, any>;
  pins: any[];
  team: string | null;
  subdomain: string | null;
  /** A type alone, or whole records. */
  records: Record<string, string | { id: string; type: string; content: string }[]>;
  zones: { id: string; name: string; status: string }[];
  routes: { id: string; pattern: string; script: string | null }[];
  /** What asking an address over HTTPS gives, by host. */
  edge: Record<string, number | string>;
  tokens: { id: string; label: string; identity: string }[] | null;
  /** What the web API was asked, in order, with Wrangler's calls in between. */
  calls: () => string[];
  /** Answers a request itself, in place of the account. */
  hook: ((method: string, path: string) => { status: number; body: any } | undefined) | null;
  stranger: 'access' | 'open';
  /** What a Worker of the user's own answers a stranger on a path of its own: a status, or no answer. One a time from a list. */
  door: number | string | (number | string)[];
  signIn: ReturnType<typeof signInStore>;
  /** What Cloudflare's statistics answer, by account; and each request to them. */
  statistics: Record<string, { databases: unknown[]; workers: unknown[] }> | string;
  asked: { headers: Record<string, string>; body: any }[];
};
let file: string;
const env = { ...process.env };
export const cloud = () => JSON.parse(fs.readFileSync(file, 'utf8'));
export const set = (change: (s: any) => void) => { const s = cloud(); change(s); fs.writeFileSync(file, JSON.stringify(s)); };
export const write = (p: string, text: string) => { const abs = path.join(t.root, p); fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, text); };
export const read = (p: string) => (fs.existsSync(path.join(t.root, p)) ? fs.readFileSync(path.join(t.root, p), 'utf8') : null);
export const onlyDb = () => [...t.dbs.values()][0]!.db;

const ok = (result: any, info = {}) => ({ status: 200, body: { success: true, errors: [], result, result_info: info } });
const no = (status: number, message: string, code = 0) => ({ status, body: { success: false, errors: [{ code, message }], result: null } });

function answer(method: string, url: URL, body: any): { status: number; body: any } {
  const at = url.pathname.replace('/client/v4', '').replace(`/accounts/${ACCOUNT}`, '');
  set((s) => s.calls.push(`${method} ${at}`));
  const hooked = t.hook?.(method, at);
  if (hooked) return hooked;
  const [, a, b, id, d, e] = at.split('/');
  const q = url.searchParams;
  if (a === 'access') {
    if (!t.team) return no(403, 'access.api.error.not_enabled', 9999);
    if (b === 'organizations') return ok({ auth_domain: t.team });
    if (b === 'identity_providers') {
      if (method === 'GET') return ok(t.pins);
      if (method === 'DELETE') return (t.pins = t.pins.filter((p) => p.id !== id)), ok({ id });
      const pin = { ...body, id: randomUUID() };
      return t.pins.push(pin), ok(pin);
    }
    if (method === 'POST') {
      const app = { ...body, id: randomUUID(), aud: `aud-${t.apps.size + 1}`, policies: body.policies.map((p: any) => ({ ...p, id: randomUUID() })) };
      return t.apps.set(app.id, app), ok(app);
    }
    if (!id) return ok([...t.apps.values()].filter((x) => x.domain === q.get('domain')));
    const app = t.apps.get(id);
    if (!app) return no(404, 'access.api.error.not_found');
    if (method === 'DELETE') return t.apps.delete(id), ok({ id });
    if (method === 'PUT' && d === 'policies') return Object.assign(app.policies.find((p: any) => p.id === e), body), ok({});
    return ok(app);
  }
  if (a === 'd1') {
    if (method === 'POST' && !id) {
      const uuid = randomUUID();
      return t.dbs.set(uuid, { name: body.name, db: openDb() }), ok({ uuid, name: body.name });
    }
    if (!id) return ok([...t.dbs].filter(([, x]) => !q.get('name') || x.name === q.get('name')).map(([uuid, x]) => ({ uuid, name: x.name })), { total_count: t.dbs.size });
    const have = t.dbs.get(id);
    if (!have) return no(404, 'The database was not found', 7404);
    if (method === 'DELETE') return t.dbs.delete(id), ok(null);
    if (body.params?.some((p: unknown) => typeof p !== 'string')) return no(400, 'params must be text');
    return ok([{ success: true, results: rows(have.db, body.sql, body.params) }]);
  }
  if (a === 'workers') {
    const s = cloud();
    if (b === 'subdomain') return t.subdomain ? ok({ subdomain: t.subdomain }) : no(404, 'not found', 10007);
    if (b === 'scripts') return s.workers[id!] ? ok({}) : no(404, 'not found', 10007);
    if (method === 'PUT') {
      const had = s.domains[body.hostname];
      if (had && had !== body.service && !body.override_existing_origin) return no(409, 'Hostname is already in use by another Worker.', 100116);
      const dns = t.records[body.hostname];
      if (dns && typeof dns !== 'string' && dns.some((r) => r.type !== 'TXT') && !body.override_existing_dns_record) return no(409, 'Hostname already has externally managed DNS records.', 100117);
      if (dns && typeof dns !== 'string') t.records[body.hostname] = dns.filter((r) => r.type === 'TXT');
      return set((x) => (x.domains[body.hostname] = body.service)), ok({ id: `id-${body.service}`, ...body });
    }
    if (method === 'DELETE') return set((x) => { for (const [h, w] of Object.entries(x.domains)) if (`id-${w}` === id) delete x.domains[h]; }), ok(null);
    return ok(Object.entries<string>(s.domains).filter(([h]) => h === q.get('hostname')).map(([hostname, service]) => ({ id: `id-${service}`, hostname, service })));
  }
  if (at.endsWith('/dns_records')) {
    const found = t.records[q.get('name')!];
    return ok(!found ? [] : typeof found === 'string' ? [{ type: found }] : found);
  }
  if (at.includes('/workers/routes')) {
    if (method === 'DELETE') return (t.routes = t.routes.filter((r) => r.id !== at.split('/').pop())), ok(null);
    return ok(t.routes);
  }
  if (a === 'zones') return ok(q.get('account.id') === ACCOUNT ? t.zones.filter((z) => !q.get('name') || z.name === q.get('name')) : []);
  return no(404, `unexpected ${method} ${at}`);
}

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
export const request = (more: Partial<Request> = {}): Request => ({ source: t.deploys.sources()[0]!, provider: 'cloudflare', account: 'Sam@x.example', project: ACCOUNT, newProject: false, people: ['sam@x.example', 'ana@x.example'], ...more });

beforeEach(() => {
  t.root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-')));
  const bin = path.join(t.root, '.bin');
  fs.mkdirSync(bin);
  fs.symlinkSync(fileURLToPath(new URL('./fake-wrangler.mjs', import.meta.url)), path.join(bin, 'wrangler'));
  file = path.join(t.root, '.cloud.json');
  fs.writeFileSync(file, JSON.stringify({ email: 'Sam@x.example', accounts: [{ id: ACCOUNT, name: 'Rivera' }], calls: [], workers: {}, domains: {} }));
  Object.assign(process.env, { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, FAKE_CLOUDFLARE: file, CLOUDFLARE_API_TOKEN: 'someone-elses' });
  Object.assign(t, { dbs: new Map(), apps: new Map(), pins: [], team: TEAM, subdomain: 'rivera', records: {}, zones: [{ id: ZONE, name: 'rivera.example', status: 'active' }], routes: [], edge: {}, tokens: [{ id: 't1', label: 'Cloudflare', identity: ACCOUNT }], hook: null, stranger: 'access', door: 401, statistics: {}, asked: [], signIn: signInStore(), calls: () => cloud().calls });
  t.services = {
    sleep: async () => {},
    accounts: {
      list: async () => t.tokens,
      call: async (account, method, args) => {
        if (account === 't1' && method === 'account') return { id: ACCOUNT, name: 'Rivera' };
        if (account !== 't1' || method !== 'request') throw new Error('no such account');
        return methods.request({ config: { accountId: ACCOUNT } }, {
          fetch: async (r) => {
            if (r.headers.authorization !== 'Bearer {{secret:TOKEN}}') throw new Error('no token');
            const got = answer(r.method, new URL(r.url), r.body && JSON.parse(r.body));
            return { status: got.status, text: JSON.stringify(got.body), headers: {} };
          },
        }, args as any);
      },
    },
    post: async (url, headers, body: any) => {
      if (url !== 'https://api.cloudflare.com/client/v4/graphql' || !String(body.query).startsWith('query ')) throw new Error(`unexpected ${url}`);
      t.asked.push({ headers, body });
      if (typeof t.statistics === 'string') throw new Error(t.statistics);
      if (headers.authorization !== 'Bearer WRANGLERS-SIGN-IN') return { status: 400, text: '{"success":false}' };
      const found = t.statistics[body.variables.account];
      return { status: 200, text: JSON.stringify(found ? { data: { viewer: { accounts: [found] } }, errors: null } : { data: null, errors: [{ message: 'Account not found', extensions: { code: 'authz' } }] }) };
    },
    // What the edge answers someone with no sign-in.
    ask: async (url) => {
      const { host, pathname } = new URL(url);
      set((s) => s.calls.push('stranger asks'));
      const edge = t.edge[host];
      if (typeof edge === 'string') throw new Error(edge);
      if (edge) return { status: edge, location: null, text: '' };
      const s = cloud();
      const worker = s.domains[host] ?? host.split('.')[0];
      if (!s.workers[worker]) throw new Error('getaddrinfo ENOTFOUND');
      if (pathname !== '/') {
        const d = Array.isArray(t.door) ? (t.door.length > 1 ? t.door.shift()! : t.door[0]!) : t.door;
        if (typeof d === 'string') throw new Error(d);
        return { status: d, location: null, text: '' };
      }
      if (t.stranger === 'access' && [...t.apps.values()].some((a) => a.domain === host)) return { status: 302, location: `https://${t.team}/cdn-cgi/access/login/${host}`, text: '' };
      return { status: 200, location: null, text: 'hello' };
    },
  };
  write('Apps/Chores/app.md', APP);
  write('Apps/Chores/view.js', 'export default () => {}; // code');
  write('Chores/Dishes.md', 'SECRET-DISHES');
  write('Private/Diary.md', 'SECRET-DIARY');
  write('.helenite/apps/chores/store.json', '{"seen":"STORED-VALUE"}');
  t.deploys = new Deploys({ root: t.root, configDir: '.helenite', providers: [cloudflare(t.services)], icons: () => ({}), flush: async () => {}, changed: () => {}, signIn: t.signIn });
});
afterEach(() => {
  process.env = { ...env };
});
