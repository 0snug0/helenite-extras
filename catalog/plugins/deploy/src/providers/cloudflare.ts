// Cloudflare: the pages on a Worker, notes and saved data in D1, sign-in by a code Cloudflare Access emails.
import script from 'page:cloudflare.js';
import { CLOUDFLARE_ACCOUNT } from '../cloudflare-token';
import { ToolError } from '../run';
import type { Services } from '../services';
import { CloudflareApi } from './cloudflare-api';
import { checkDomain, domainError } from './cloudflare-domain';
import { CloudflareSession, oneTimePin, team } from './cloudflare-session';
import { skillText, SKILL_PATH } from './cloudflare-skill';
import { signedIn, TOOL } from './cloudflare-tool';
import { cloudflareUsage } from './cloudflare-usage';
import { cloudflareWorker } from './cloudflare-worker-app';
import { slugId } from './slug';
import type { Plan, Provider, ToolState } from './types';

const ZERO_TRUST = 'https://developers.cloudflare.com/cloudflare-one/setup/';
const dash = (account: string, page = '') => `https://dash.cloudflare.com/${account}${page}`;
/** Workers Free, from https://developers.cloudflare.com/d1/platform/limits/ */
const FREE_DATABASES = 10;

export function cloudflare(services: Services): Provider {
  const tokens = async () => (await services.accounts.list(CLOUDFLARE_ACCOUNT)) ?? [];
  const apiOf = async (project: string) => {
    const token = (await tokens()).find((a) => a.identity === project);
    if (!token) throw new ToolError('This project has no token for this Cloudflare account. Add one under Providers.');
    return new CloudflareApi(services, token.id);
  };
  /** The accounts both Wrangler and a token reach. */
  const usable = async () => {
    const [who, all] = await Promise.all([signedIn(), tokens()]);
    return (who?.accounts ?? []).filter((a) => all.some((t) => t.identity === a.id));
  };

  const usage = cloudflareUsage(services);
  const self: Provider = {
    id: 'cloudflare',
    name: 'Cloudflare',
    kinds: ['app', 'site', 'worker'],
    for: (kind) => (kind === 'worker' ? ownWorker : undefined),
    install: 'npm install -g wrangler',
    signIn: `${TOOL} login`,
    script,
    form: {
      signIn: 'They get a code by email',
      method: 'A code by email',
      emails: 'Their emails',
      project: { label: 'Account', hint: 'Your Cloudflare account' },
      files: 'Only for these people',
      fields: [{ id: 'domain', label: 'Your domain', hint: 'Empty: a workers.dev address', placeholder: 'app.example.com', empty: 'A workers.dev address', check: domainError }],
    },

    async state(): Promise<ToolState> {
      try {
        const who = await signedIn();
        if (!who) return { state: 'signed-out', message: `Run ${this.signIn} in a terminal.` };
        const needs = (what: string, short: string, message: string, more = {}): ToolState => ({ state: 'needs', account: who.email, what, short, message, ...more });
        const all = await services.accounts.list(CLOUDFLARE_ACCOUNT);
        if (!all) return needs('needs to be on for all projects', 'Needs all projects', 'Turn this plugin on for all projects, under Plugins in Settings. Helenite keeps the token that sets who can open your apps only for a plugin that is on everywhere.', { settings: true });
        if (!all.length) return needs('needs a token for sign-in rules', 'Needs a token', '');
        if (!who.accounts.some((a) => all.some((t) => t.identity === a.id))) return needs('the token is for another account', 'Token for another account', `Wrangler is signed in to ${who.accounts.map((a) => a.name).join(', ') || 'no account'}. Add a token for that account, or sign in to the other one with: ${this.signIn}`);
        return { state: 'ready', account: who.email };
      } catch (e) {
        return { state: e instanceof ToolError ? e.kind : 'failed', message: (e as Error).message };
      }
    },

    projects: usable,
    newId: slugId,

    async address({ id, project, extra }) {
      if (extra.domain) return `https://${extra.domain}`;
      const sub = (await (await apiOf(project)).find<{ subdomain?: string }>('/workers/subdomain'))?.subdomain;
      if (!sub) throw new ToolError('This Cloudflare account has no workers.dev address yet. Open Workers in the dashboard once, or use your own domain.');
      return `https://${id}.${sub}.workers.dev`;
    },

    pages: (record) => [{ name: 'Cloudflare', url: dash(record.project, `/workers/services/view/${record.id}/production`) }],

    async plan({ project, source, extra }): Promise<Plan> {
      const api = await apiOf(project);
      const isApp = source.kind === 'app';
      const first: NonNullable<Plan['first']> = [];
      const creates = ['A Worker, for the pages'];
      const costs = ['On the paid Workers plan, use above what it includes costs money. This plugin cannot see which plan you have.'];
      const facts = ['On the free Workers plan nothing can cost money: past 100,000 requests a day, it stops until the next day.'];
      if (extra.domain) {
        await checkDomain(api, project, extra.domain, null);
        creates.push(`A DNS record and a certificate for ${extra.domain}. Its name appears in public certificate logs`);
      } else if (!(await api.find<{ subdomain?: string }>('/workers/subdomain'))?.subdomain) {
        first.push({ text: 'This account has no workers.dev address yet. Open Workers in the dashboard once to get one, or use your own domain.', url: dash(project, '/workers-and-pages') });
      }
      if (!isApp) return { creates, costs, facts, first };
      creates.push('A database (D1), for the notes and saved data', 'A rule in Cloudflare Access, for who can open it');
      if (!(await team(api))) first.push({ text: 'Set up Zero Trust once in this account. Cloudflare asks for payment details, also for the free plan (up to 50 people).', url: ZERO_TRUST });
      else if (!(await oneTimePin(api))) creates.push('Sign-in by a code sent by email, for the account');
      const { info } = await api.send('GET', '/d1/database', { query: { per_page: '10' } });
      if (Number(info.total_count) >= FREE_DATABASES) costs.push(`This account has ${info.total_count} databases. The free plan allows ${FREE_DATABASES}, so Cloudflare may refuse another.`);
      facts.push('Zero Trust is free for up to 50 people in all your apps.');
      return { creates, costs, facts, first };
    },

    async open(record, saved) {
      return new CloudflareSession(await apiOf(record.project), services, record, saved);
    },

    usage,

    leaves: (record) => [
      ...(record.made.pin ? ['the sign-in by code'] : []),
      ...(record.extra?.domain ? [`the certificate for ${record.extra.domain}`] : []),
    ],

    actions: (state) => [
      ...(state.state === 'needs' && state.settings ? [] : [{ id: 'token', icon: 'key', label: state.state === 'ready' ? 'Change the token' : 'Add a token', connect: CLOUDFLARE_ACCOUNT }]),
      { id: 'agents', icon: 'bot', label: 'Let agents use Cloudflare', screen: 'agents' as const },
    ],

    agents: {
      title: 'Agents and Cloudflare',
      text: 'Adds Cloudflare’s own MCP server to Claude Code. On its consent screen pick Read only.',
      command: 'claude mcp add --transport http cloudflare https://mcp.cloudflare.com/mcp',
      skill: { path: SKILL_PATH, text: skillText },
    },
  };
  const ownWorker = cloudflareWorker({ id: self.id, name: self.name, install: self.install, signIn: self.signIn, script, pages: self.pages, usage }, services);
  return self;
}
