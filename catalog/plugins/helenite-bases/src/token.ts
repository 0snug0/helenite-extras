// What the stored Cloudflare token is used for: D1, and nothing else. accounts.ts offers it as an account type; a request
// names no account id, and only the ones listed here go out.

/** `<plugin id>:<type>`, as Helenite names it. */
export const ACCOUNT_TYPE = 'helenite-bases:cloudflare';
export const API = 'https://api.cloudflare.com/client/v4';
/** All online bases of one Cloudflare account share this database, a table each. */
export const DATABASE = 'helenite-bases';

export interface ApiRequest {
  method: 'GET' | 'POST';
  /** Below the account: `/d1/database…`. */
  path: string;
  body?: unknown;
}

const LIST = `/d1/database?name=${DATABASE}`;
const QUERY = /^\/d1\/database\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/query$/;

export function requestUrl(r: ApiRequest, accountId: string): string {
  const allowed = r.method === 'GET' ? r.path === LIST : r.method === 'POST' && (r.path === '/d1/database' || QUERY.test(r.path));
  if (!allowed) throw new Error(`Bases does not ask Cloudflare for ${r.method} ${r.path}.`);
  if (!/^[0-9a-f]{32}$/.test(accountId)) throw new Error('This Cloudflare account has no valid account id. Connect it again.');
  return `${API}/accounts/${accountId}${r.path}`;
}

/** The permission the token needs, as Cloudflare's token page names it. */
export const PERMISSION = 'Account: D1, Edit';
/** Cloudflare's own link to the token page of the account that is open there. */
export const TOKEN_PAGE = 'https://dash.cloudflare.com/?to=/:account/api-tokens';
