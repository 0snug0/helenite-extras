// What the stored Cloudflare token is used for. accounts.ts offers it to the plugin as an account type; requests name an
// account's things without its id, and only the ones listed here go out.

/** `<plugin id>:<type>`, as Helenite names it. */
export const CLOUDFLARE_ACCOUNT = 'deploy:cloudflare';
export const API = 'https://api.cloudflare.com/client/v4';

export interface ApiRequest {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** `/access/apps` for the account's own, or `/zones…`. */
  path: string;
  query?: Record<string, string>;
  body?: unknown;
}

const ID = '[0-9a-f-]{32,36}';
const ALLOWED: Record<ApiRequest['method'], RegExp> = {
  GET: new RegExp(`^/(access/(organizations|identity_providers|apps(/${ID})?)|d1/database(/${ID})?|workers/(subdomain|domains|scripts/[a-z0-9-]+/settings)|zones(/${ID}/(dns_records|workers/routes))?)$`),
  POST: new RegExp(`^/(access/(identity_providers|apps)|d1/database(/${ID}/query)?)$`),
  PUT: new RegExp(`^/(access/apps/${ID}/policies/${ID}|workers/domains)$`),
  DELETE: new RegExp(`^/(access/(identity_providers|apps)/${ID}|d1/database/${ID}|workers/domains/[0-9a-zA-Z-]+|zones/${ID}/workers/routes/${ID})$`),
};

export function requestUrl(r: ApiRequest, accountId: string): string {
  if (!ALLOWED[r.method]?.test(r.path)) throw new Error(`Deploy does not ask Cloudflare for ${r.method} ${r.path}.`);
  if (!/^[0-9a-f]{32}$/.test(accountId)) throw new Error('This Cloudflare account has no valid account id. Connect it again.');
  const query = new URLSearchParams(r.query ?? {}).toString();
  return `${API}${r.path.startsWith('/zones') ? '' : `/accounts/${accountId}`}${r.path}${query ? `?${query}` : ''}`;
}

/** The permissions the token needs, as Cloudflare's token page names them. */
const WORKERS = 'Account: Workers product, Editor role';
const ZONE = 'Zone: Zone, Read';
const DNS = 'Zone: DNS, Read';
const ROUTES = 'Zone: Workers Routes, Edit';
const POLICIES = 'Account: Access: Apps and Policies, Edit';
const SIGN_IN = 'Account: Access: Organizations, Identity Providers, and Groups, Edit';
const D1 = 'Account: D1, Edit';

/** The same, by what needs them. */
export const PERMISSIONS: { title: string; items: string[] }[] = [
  { title: 'Make an API token in Cloudflare for the one account you use. It always needs:', items: [WORKERS] },
  { title: 'For your own domain, also:', items: [ZONE, DNS, ROUTES] },
  { title: 'For apps that show your notes online, also:', items: [POLICIES, SIGN_IN, D1] },
];

/** Which permission each request needs, and what it does. The first that fits counts. */
const NEEDS: { method?: ApiRequest['method']; path: RegExp; does: string; needs: string[] }[] = [
  { path: /^\/access\/apps/, does: 'set who can open your apps', needs: [POLICIES] },
  { path: /^\/access\//, does: 'read or set how people sign in', needs: [SIGN_IN] },
  { path: /^\/d1\//, does: 'use databases', needs: [D1] },
  // Cloudflare does not say which of the two it missed. Reading the routes works with less, so that is no proof.
  { method: 'PUT', path: /^\/workers\/domains/, does: 'add an address to a Worker', needs: [WORKERS, ROUTES] },
  // By Cloudflare's API reference; another page of theirs says Editor is enough, so that is what the form asks for.
  { method: 'DELETE', path: /^\/workers\/domains/, does: 'take an address off a Worker', needs: ['Account: Workers product, Admin role'] },
  { path: /^\/workers\//, does: 'read Workers', needs: [WORKERS] },
  { path: /^\/zones\/[^/]+\/dns_records/, does: 'read DNS records', needs: [DNS] },
  { method: 'DELETE', path: /^\/zones\/[^/]+\/workers\/routes/, does: 'delete routes', needs: [ROUTES] },
  { path: /^\/zones\/[^/]+\/workers\/routes/, does: 'read routes', needs: [ROUTES] },
  { path: /^\/zones/, does: 'read domains', needs: [ZONE] },
];

/** What to say when Cloudflare refuses the token for this request. */
export function permissionText(method: ApiRequest['method'], path: string): string {
  const n = NEEDS.find((x) => (!x.method || x.method === method) && x.path.test(path));
  return n ? `The token may not ${n.does}. In Cloudflare, add this to it: ${n.needs.join(', and ')}.` : 'The token may not do this. Check its permissions in Cloudflare.';
}

/** Cloudflare's own link to the token page of the account that is open there. */
export const TOKEN_PAGE = 'https://dash.cloudflare.com/?to=/:account/api-tokens';
