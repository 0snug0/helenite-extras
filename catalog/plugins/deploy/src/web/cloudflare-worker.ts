// The Worker of one app. Every request, for a page file or for data, has to carry a token Cloudflare Access signed for this
// app and an email on the app's own list; then it gets the file, or the notes the app's patterns allow. The list is looked
// up each time, so taking a person off works at once, also while their sign-in still lasts.
import { isNotePath, mayRead, mayWrite } from '../paths';
import { signedInEmail } from './cloudflare-jwt';
import { MAX_TEXT, PREFIX, SQL } from './cloudflare-schema';

interface Statement {
  bind(...values: unknown[]): Statement;
  all<T>(): Promise<{ results: T[] }>;
}
export interface Env {
  DB: { prepare(sql: string): Statement };
  ASSETS: { fetch(r: Request): Promise<Response> };
  TEAM: string;
  AUD: string;
  CODE: string;
}
interface AppRow { name: string; settings: Record<string, unknown>; read: string; write: string }

const headers = (code: boolean): Record<string, string> => ({
  'content-security-policy': [
    "default-src 'self'", `script-src 'self'${code ? ' blob:' : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
    "connect-src 'self'", "form-action 'none'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
  ].join('; '),
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  // Nothing of the app stays in a cache others share.
  'cache-control': 'private, no-cache',
});

const refuse = (status: number, text: string) => new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const answer = (value: unknown) => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const size = (text: string) => new TextEncoder().encode(text).length;

async function handle(request: Request, env: Env): Promise<Response> {
  let email: string | null;
  try {
    email = await signedInEmail(request.headers.get('cf-access-jwt-assertion'), { team: env.TEAM, aud: env.AUD });
  } catch {
    return refuse(503, 'Your sign-in could not be checked. Try again in a minute.');
  }
  if (!email) return refuse(403, 'Sign in to open this app.');
  const rows = async <T>(sql: string, ...values: unknown[]) => (await env.DB.prepare(sql).bind(...values).all<T>()).results;
  const meta = Object.fromEntries((await rows<{ name: string; value: string }>('SELECT name, value FROM meta')).map((r) => [r.name, JSON.parse(r.value)]));
  if (!Array.isArray(meta.people) || !meta.people.includes(email)) return refuse(403, `${email} is not on the list of people who can open this app. To use another email, open /cdn-cgi/access/logout`);

  const url = new URL(request.url);
  if (url.pathname.startsWith(PREFIX)) return data(request, url, email, meta.app as AppRow, rows);
  if (request.method !== 'GET' && request.method !== 'HEAD') return refuse(405, 'Only GET.');
  const file = await env.ASSETS.fetch(request);
  const out = new Response(file.body, file);
  for (const [k, v] of Object.entries(headers(env.CODE === '1'))) out.headers.set(k, v);
  return out;
}

type Rows = <T>(sql: string, ...values: unknown[]) => Promise<T[]>;

async function data(request: Request, url: URL, email: string, app: AppRow | undefined, rows: Rows): Promise<Response> {
  if (!app) return refuse(503, 'This app is not fully online yet.');
  const { method } = request;
  const what = `${method} ${url.pathname.slice(PREFIX.length)}`;
  // Another site can make a browser send a request with this person's cookies: it cannot name this address as its own.
  if (method !== 'GET' && request.headers.get('origin') !== url.origin) return refuse(403, 'Not from this app.');
  const body = async (): Promise<Record<string, unknown>> => {
    try {
      const b = await request.json();
      return b && typeof b === 'object' ? (b as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  };
  if (what === 'GET app') return answer({ ...app, email });
  if (what === 'GET notes') {
    const all = await rows<{ path: string; text: string; changed: number }>('SELECT path, text, changed FROM notes WHERE readable = 1');
    return answer(all.filter((n) => mayRead(app.read, n.path)).map((n) => ({ path: n.path, text: n.text, mtime: n.changed })));
  }
  if (what === 'GET note') {
    const path = url.searchParams.get('path') ?? '';
    if (!mayRead(app.read, path)) return refuse(403, 'This note is outside what the app may read.');
    const [note] = await rows<{ text: string; version: string }>('SELECT text, version FROM notes WHERE path = ?1', path);
    return answer(note ?? { text: null, version: null });
  }
  if (what === 'PUT note') {
    const { path, text, version } = await body();
    if (typeof path !== 'string' || !isNotePath(path) || !mayWrite(app.write, path)) return refuse(403, 'This note is outside what the app may write.');
    if (typeof text !== 'string') return refuse(400, 'A note is text.');
    if (size(text) > MAX_TEXT) return refuse(413, `${path} is too large: a note can be 900 KB.`);
    const readable = mayRead(app.read, path);
    const row = [path, text, readable ? 1 : 0, email, Date.now()];
    if (readable && version !== null && typeof version !== 'string') return refuse(400, 'Name the version this replaces.');
    const done = !readable ? await rows(SQL.putNote, ...row) : version === null ? await rows(SQL.addNote, ...row) : await rows(SQL.replaceNote, ...row, version);
    return done.length ? answer({}) : refuse(409, 'The note changed.');
  }
  if (what === 'GET store') {
    return answer(Object.fromEntries((await rows<{ name: string; value: string }>('SELECT name, value FROM store')).map((r) => [r.name, JSON.parse(r.value)])));
  }
  if (what === 'PUT store' || what === 'DELETE store') {
    const { key, value } = await body();
    if (typeof key !== 'string' || !key || size(key) > 700) return refuse(400, 'Name what to save.');
    if (method === 'DELETE') return await rows('DELETE FROM store WHERE name = ?1', key), answer({});
    const text = JSON.stringify(value ?? null);
    if (size(text) > MAX_TEXT) return refuse(413, `"${key}" is too large to save.`);
    await rows(SQL.setStore, key, text, email, Date.now());
    return answer({});
  }
  return refuse(404, 'There is nothing here.');
}

export default { fetch: handle };
