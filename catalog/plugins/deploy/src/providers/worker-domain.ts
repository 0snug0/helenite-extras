// An address of the user's own for an app with its own Worker, as a Cloudflare custom domain. Through the web API and not
// Wrangler, which replaces whatever is there when it has no terminal. Nothing in use is replaced unless its key was agreed to.
// https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
import { CLOUDFLARE_ACCOUNT, TOKEN_PAGE } from '../cloudflare-token';
import { ToolError } from '../run';
import type { Services } from '../services';
import { ApiError, CloudflareApi } from './cloudflare-api';
import { detachDomain, domainError, findZone } from './cloudflare-domain';
import type { Link, Online, OwnDomain } from './types';

const HOUR = 60 * 60_000;
/** Records that answer for the address itself. Mail and text records do not. */
const ANSWERS = ['A', 'AAAA', 'CNAME', 'HTTPS', 'SVCB', 'NS'];
const TOKEN_LINK: Link = { url: TOKEN_PAGE, label: 'Open Cloudflare’s token page' };

/** There is no token this can use. `settings`: the plugin has to be on for all projects first. */
export class NeedsToken extends ToolError {
  constructor(message: string, readonly action: 'token' | 'settings') {
    super(message);
  }
}
/** Something the user can put right in Cloudflare, and where. */
export class DomainProblem extends ToolError {
  constructor(message: string, readonly link: Link) {
    super(message);
  }
}
/** Something is there that the user did not agree to replace. */
export class Changed extends ToolError {}

/** One thing that uses the address. */
export interface InUse {
  /** What it is and what it holds, so a changed one counts as new. */
  key: string;
  kind: 'worker' | 'dns' | 'wildcard' | 'route';
  text: string;
  /** What Replace does with it. Null: it is not replaced from here. */
  then: string | null;
}
export interface Look {
  host: string;
  zone: { id: string; name: string };
  /** It is this Worker's already, turned on or off. */
  ours: 'on' | 'off' | null;
  inUse: InUse[];
  /** Not in the way. */
  kept: string[];
  /** Where to change what is not replaced from here. */
  link?: Link;
}

interface Attached { id: string; hostname: string; service: string; enabled?: boolean }
interface DnsRecord { id: string; type: string; name: string; content?: string }
interface Route { id: string; pattern: string; script?: string | null }

/** What was typed or pasted, as an address. Throws in words. */
export function hostOf(text: string): string {
  const typed = text.trim().toLowerCase();
  if (typed.includes('*')) throw new ToolError('Write one address, without *.');
  let host = '';
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(typed) ? typed : `https://${typed}`).hostname.replace(/\.$/, '');
  } catch {}
  if (!host || domainError(host)) throw new ToolError('Write an address, such as tools.example.com.');
  if (/(^|\.)workers\.dev$/.test(host)) throw new ToolError('Write an address in a domain of your own. workers.dev is Cloudflare’s.');
  return host;
}

const routeHost = (pattern: string) => pattern.toLowerCase().replace(/^[a-z*]+:\/\//, '').split('/')[0]!;
/** Whether requests to this address can go to the route. `*` stands for anything, also for nothing. */
export const routeFits = (pattern: string, host: string): boolean =>
  new RegExp(`^${routeHost(pattern).split('*').map((p) => p.replace(/[.\\+?^${}()|[\]]/g, '\\$&')).join('.*')}$`).test(host);

const list = (all: string[]) => new Intl.ListFormat('en').format(all);

export async function openDomain(services: Services, o: Online): Promise<WorkerDomain> {
  const all = await services.accounts.list(CLOUDFLARE_ACCOUNT);
  if (!all) throw new NeedsToken('Turn this plugin on for all projects, under Plugins in Settings. Your own domain needs a Cloudflare token, and Helenite keeps one only for a plugin that is on everywhere.', 'settings');
  const token = all.find((a) => a.identity === o.project);
  if (!token) throw new NeedsToken(all.length ? `The Cloudflare token is for another account than the one ${o.source.name} is in.` : 'Deploy needs a Cloudflare token to see what an address is used for. Wrangler’s sign-in cannot.', 'token');
  return new WorkerDomain(new CloudflareApi(services, token.id), services, token.id, o.project, o.id);
}

export class WorkerDomain {
  constructor(private api: CloudflareApi, private services: Services, private token: string, private account: string, private worker: string) {}

  private dash = (page: string, label: string): Link => ({ url: `https://dash.cloudflare.com/${this.account}${page}`, label });
  private routesPage = (zone: string) => this.dash(`/${zone}/workers`, 'Open the routes in Cloudflare');
  private dnsPage = (zone: string) => this.dash(`/${zone}/dns/records`, 'Open the DNS records in Cloudflare');

  private attached = async (host: string) => (await this.api.get<Attached[]>('/workers/domains', { hostname: host })).find((d) => d.hostname === host);
  private records = (zone: string, name: string) => this.api.get<DnsRecord[]>(`/zones/${zone}/dns_records`, { name });
  /** The routes that take the address from this Worker: a route comes before a custom domain. */
  private async routes(zone: string, host: string): Promise<Route[]> {
    return (await this.api.get<Route[]>(`/zones/${zone}/workers/routes`)).filter((r) => routeFits(r.pattern, host) && r.script !== this.worker);
  }

  private async notThere(): Promise<DomainProblem> {
    const [zones, said] = await Promise.all([
      this.api.get<{ name: string }[]>('/zones', { 'account.id': this.account, per_page: '50' }),
      (this.services.accounts.call(this.token, 'account') as Promise<{ name?: string }>).catch(() => null),
    ]);
    const where = !said?.name ? 'this Cloudflare account' : /account$/i.test(said.name) ? said.name : `the account ${said.name}`;
    const page = this.dash('/home/domains', 'Open your domains in Cloudflare');
    if (!zones.length) return new DomainProblem(`The token reaches no domain in ${where}. Add the domain to Cloudflare, or add this to the token: Zone: Zone, Read.`, page);
    const names = zones.map((z) => z.name);
    const shown = names.length > 6 ? [...names.slice(0, 5), `${names.length - 5} more`] : names;
    return new DomainProblem(`The token reaches no domain for this address in ${where}. It reaches ${list(shown)}. Add the domain to Cloudflare, or add it to the token’s zones.`, page);
  }

  /** What is at the address now. Only reads. */
  async look(host: string): Promise<Look> {
    const zone = await findZone(this.api, this.account, host);
    if (!zone) throw await this.notThere();
    if (zone.status !== 'active') throw new DomainProblem(`${zone.name} is not active in Cloudflare yet. Finish setting it up there first.`, this.dash(`/${zone.id}`, 'Open the domain in Cloudflare'));
    const has = await this.attached(host);
    const ours = has?.service === this.worker ? (has.enabled === false ? 'off' : 'on') : null;
    const inUse: InUse[] = [];
    if (has && !ours) inUse.push({ key: `worker:${has.service}`, kind: 'worker', text: `Own domain of the Worker ${has.service}`, then: `Own domain of the Worker ${has.service} moves to ${this.worker}` });

    const all = await this.records(zone.id, host);
    const says = (r: DnsRecord) => `${r.type}${r.content ? ` to ${r.content}` : ''}`;
    const key = (kind: string, r: DnsRecord) => `${kind}:${r.id}:${r.type}:${r.content ?? ''}`;
    for (const r of all.filter((x) => ANSWERS.includes(x.type))) {
      // A custom domain's own record, which goes where the domain goes.
      if (ours || (has && r.type === 'AAAA' && r.content === '100::')) continue;
      const text = `DNS record: ${says(r)}`;
      if (r.type === 'NS') inUse.push({ key: key('dns', r), kind: 'dns', text: `${text}. Other name servers answer for this address, so change it in Cloudflare`, then: null });
      else inUse.push({ key: key('dns', r), kind: 'dns', text, then: `${text} is replaced` });
    }
    // A wildcard answers only for a name with no record of its own, and the closest one does.
    if (!all.length && !has) {
      const above = host.slice(0, -zone.name.length - 1).split('.').slice(1);
      for (let i = 0; host !== zone.name && i <= above.length; i++) {
        const name = ['*', ...above.slice(i), zone.name].join('.');
        const wild = await this.records(zone.id, name);
        for (const r of wild.filter((x) => ANSWERS.includes(x.type))) {
          const text = `DNS record for ${name}: ${says(r)}`;
          inUse.push({ key: key('wildcard', r), kind: 'wildcard', text, then: `${text}, no longer answers for this address. It stays for all others` });
        }
        if (wild.length) break;
      }
    }
    const routes = await this.routes(zone.id, host);
    for (const r of routes) {
      const text = `Route: ${r.pattern}, to ${r.script ? `the Worker ${r.script}` : 'no Worker'}`;
      const wide = routeHost(r.pattern).includes('*');
      inUse.push({ key: `route:${r.id}:${r.pattern}:${r.script ?? ''}`, kind: 'route', text: wide ? `${text}. It covers other addresses too, so change it in Cloudflare` : text, then: wide ? null : `${text}, is deleted` });
    }
    const fixed = inUse.find((x) => !x.then);
    return {
      host, zone: { id: zone.id, name: zone.name }, ours, inUse,
      kept: [...new Set(all.filter((r) => !ANSWERS.includes(r.type)).map((r) => `DNS record: ${r.type}`))],
      ...(fixed ? { link: fixed.kind === 'route' ? this.routesPage(zone.id) : this.dnsPage(zone.id) } : {}),
    };
  }

  /** Throws when something is there that was not agreed to. */
  private checkAgreed(look: Look, agreed: string[]): void {
    const fresh = look.inUse.filter((x) => !x.then || !agreed.includes(x.key));
    if (fresh.length) throw new Changed(`Something else is at ${look.host} now: ${list(fresh.map((x) => x.text))}. Nothing was replaced.`);
  }

  /** `start` gets what is there, and runs before anything changes. Safe to run again. */
  async add(host: string, agreed: string[], start: (look: Look) => Promise<void>): Promise<void> {
    const now = await this.look(host);
    this.checkAgreed(now, agreed);
    await start(now);
    if (now.ours !== 'on') {
      const has = (kind: InUse['kind']) => now.inUse.some((x) => x.kind === kind);
      // Without these Cloudflare answers 409 when something is there, so what came since the look is not taken over.
      await this.api.put('/workers/domains', {
        hostname: host, service: this.worker, zone_id: now.zone.id, zone_name: now.zone.name, enabled: true, previews_enabled: false,
        ...(has('worker') ? { override_existing_origin: true } : {}),
        ...(has('dns') ? { override_existing_dns_record: true } : {}),
      });
    }
    // Last: until now they answered for the address.
    for (const x of now.inUse) if (x.kind === 'route') await this.api.remove(`/zones/${now.zone.id}/workers/routes/${x.key.split(':')[1]}`);
  }

  /** Where adding is after a step failed: what counts is what is there, not what was answered. */
  async stopped(d: OwnDomain, e: unknown): Promise<Pick<OwnDomain, 'state' | 'why' | 'link' | 'fix'>> {
    if (e instanceof Changed) return { state: 'adding', why: e.message, fix: 'check' };
    const why = said(e);
    const link = problemLink(e);
    const now = await this.look(d.host).catch(() => null);
    if (now?.ours === 'on') {
      const left = now.inUse.map((x) => x.text);
      return left.length ? { state: 'failed', why: `This still comes before the address: ${list(left)}. ${why}`, link: link ?? this.routesPage(now.zone.id), fix: 'retry' } : { state: 'waiting' };
    }
    try {
      if (now) this.checkAgreed(now, d.replaces);
    } catch (x) {
      return { state: 'adding', why: (x as Error).message, fix: 'check' };
    }
    const dns = now?.inUse.filter((x) => x.kind === 'dns') ?? [];
    // Cloudflare's reference does not say that it replaces records for this request.
    if (dns.length && e instanceof ApiError && !e.refused && e.status < 500) return { state: 'adding', why: `Cloudflare did not replace this: ${list(dns.map((x) => x.text))}. Delete it in Cloudflare, then try again. It said: ${why}`, link: this.dnsPage(d.zone.id), fix: 'retry' };
    return { state: 'adding', why, ...(link ? { link } : {}), fix: 'retry' };
  }

  /** Whether it works, found by trying it: the token may not read certificates. */
  async state(d: OwnDomain): Promise<Pick<OwnDomain, 'state' | 'why' | 'link' | 'fix'>> {
    const failed = (why: string, link?: Link): Pick<OwnDomain, 'state' | 'why' | 'link'> => ({ state: 'failed', why, ...(link ? { link } : {}) });
    const has = await this.attached(d.host);
    if (!has) return failed('It was taken off in Cloudflare. Remove it here, then add it again.');
    if (has.service !== this.worker) return failed(`It belongs to the Worker ${has.service} now. That was changed in Cloudflare.`);
    if (has.enabled === false) return failed('It is turned off in Cloudflare.', this.workerPage());
    const [route] = await this.routes(d.zone.id, d.host);
    if (route) return failed(`The route ${route.pattern}, to ${route.script ? `the Worker ${route.script}` : 'no Worker'}, comes before it.`, this.routesPage(d.zone.id));
    let why: string;
    try {
      const { status } = await this.services.ask(`https://${d.host}/`);
      // Cloudflare's own errors, from before the address is set up everywhere.
      if (status < 520 || status > 530) return { state: 'active' };
      why = `Cloudflare answers with error ${status}.`;
    } catch (e) {
      why = `It does not answer: ${(e as Error).message}`;
    }
    if (d.state === 'active') return failed(why);
    if (Date.now() - (d.since ?? 0) < HOUR) return { state: 'waiting' };
    return failed('No certificate after an hour. Cloudflare says why under Edge Certificates.', this.dash(`/${d.zone.id}/ssl-tls/edge-certificates`, 'Open Edge Certificates'));
  }

  workerPage = (): Link => this.dash(`/workers/services/view/${this.worker}/production/settings`, 'Open the Worker in Cloudflare');

  /** Takes the address off this Worker, and off no other. Says so when its DNS record is still there. */
  async remove(host: string, zone?: string): Promise<string | null> {
    try {
      if (!(await detachDomain(this.api, host, this.worker)) || !zone) return null;
    } catch (e) {
      if (e instanceof ApiError && e.refused) throw new DomainProblem(`${e.message} Or take ${host} off by hand there, then remove it here.`, this.workerPage());
      throw e;
    }
    for (let turn = 0; ; turn++) {
      const left = (await this.records(zone, host).catch(() => [])).find((r) => r.type === 'AAAA' && r.content === '100::');
      if (!left) return null;
      if (turn) return `Cloudflare still has the DNS record of ${host} (AAAA to 100::). Delete it there if it stays.`;
      await this.services.sleep(3000);
    }
  }
}

/** Why something failed, in words. */
export function said(e: unknown): string {
  const { message } = e as Error;
  if (e instanceof ToolError || !/ENOTFOUND|ECONN|ENET|EAI_AGAIN|ETIMEDOUT|ERR_|fetch failed|network|socket|time[d ]*out/i.test(message)) return message;
  return NO_CONNECTION;
}
export const NO_CONNECTION = 'no connection to Cloudflare.';
/** For the page, when the token was refused. */
export const problemLink = (e: unknown): Link | undefined => (e instanceof DomainProblem ? e.link : e instanceof ApiError && e.refused ? TOKEN_LINK : undefined);
