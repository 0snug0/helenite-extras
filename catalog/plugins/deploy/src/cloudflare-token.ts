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
  GET: new RegExp(`^/(access/(organizations|identity_providers|apps(/${ID})?)|d1/database(/${ID})?|workers/(subdomain|domains|scripts/[a-z0-9-]+/settings)|zones(/${ID}/dns_records)?)$`),
  POST: new RegExp(`^/(access/(identity_providers|apps)|d1/database(/${ID}/query)?)$`),
  PUT: new RegExp(`^/access/apps/${ID}/policies/${ID}$`),
  DELETE: new RegExp(`^/(access/(identity_providers|apps)/${ID}|d1/database/${ID}|workers/domains/[0-9a-zA-Z-]+)$`),
};

export function requestUrl(r: ApiRequest, accountId: string): string {
  if (!ALLOWED[r.method]?.test(r.path)) throw new Error(`Deploy does not ask Cloudflare for ${r.method} ${r.path}.`);
  if (!/^[0-9a-f]{32}$/.test(accountId)) throw new Error('This Cloudflare account has no valid account id. Connect it again.');
  const query = new URLSearchParams(r.query ?? {}).toString();
  return `${API}${r.path.startsWith('/zones') ? '' : `/accounts/${accountId}`}${r.path}${query ? `?${query}` : ''}`;
}

/** The permissions the token needs, as Cloudflare's token page names them. */
export const PERMISSIONS = [
  'Account: Access: Apps and Policies, Edit',
  'Account: Access: Organizations, Identity Providers, and Groups, Edit',
  'Account: D1, Edit',
  'Account: Workers product, Editor role',
];
export const DOMAIN_PERMISSIONS = ['Zone: Zone, Read', 'Zone: DNS, Read', 'Zone: Workers Routes, Edit'];
/** Cloudflare's own link to the token page of the account that is open there. */
export const TOKEN_PAGE = 'https://dash.cloudflare.com/?to=/:account/api-tokens';
