// The user's own domain. Without a terminal, Wrangler takes a domain over from another Worker or DNS record without asking,
// so this looks first and refuses.
import { ToolError } from '../run';
import type { CloudflareApi } from './cloudflare-api';

const HOST = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/;
export const domainError = (value: string): string | null =>
  !value || HOST.test(value) ? null : 'Write a domain, such as app.example.com, without https:// and in lower case.';

export interface Zone {
  id: string;
  name: string;
  status: string;
}
/** The domain in this account that holds this address: the longest name that fits. Null: none the token reaches. */
export async function findZone(api: CloudflareApi, account: string, host: string): Promise<Zone | null> {
  const parts = host.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    const name = parts.slice(i).join('.');
    const [zone] = await api.get<Zone[]>('/zones', { name, 'account.id': account });
    if (zone) return { id: zone.id, name, status: zone.status };
  }
  return null;
}

/** Throws unless the domain is in this account and free, or already this Worker's. */
export async function checkDomain(api: CloudflareApi, account: string, domain: string, worker: string | null): Promise<void> {
  const on = await api.get<{ hostname: string; service: string }[]>('/workers/domains', { hostname: domain });
  const has = on.find((d) => d.hostname === domain);
  if (has && has.service === worker) return;
  if (has) throw new ToolError(`${domain} already belongs to the Worker ${has.service}. Use another address.`);
  const zone = await findZone(api, account, domain);
  if (!zone) throw new ToolError(`${domain} is not a domain of this Cloudflare account, or the token may not read it.`);
  if (zone.status !== 'active') throw new ToolError(`${zone.name} is not active in Cloudflare yet. Finish setting it up there first.`);
  const records = await api.get<{ type: string }[]>(`/zones/${zone.id}/dns_records`, { name: domain });
  if (records.length) throw new ToolError(`${domain} is already in use: it has a DNS record (${records[0]!.type}). Use another address.`);
}

/** Takes the domain off this Worker, and off no other. False when it was not this Worker's. */
export async function detachDomain(api: CloudflareApi, domain: string, worker: string): Promise<boolean> {
  const on = await api.get<{ id: string; hostname: string; service: string }[]>('/workers/domains', { hostname: domain });
  const ours = on.find((d) => d.hostname === domain && d.service === worker);
  if (ours) await api.remove(`/workers/domains/${ours.id}`);
  return !!ours;
}
