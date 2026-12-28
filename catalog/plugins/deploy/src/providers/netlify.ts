// Netlify: a page host. It serves files to anyone, so an app's notes and sign-in are elsewhere (pair.ts).
import { ToolError } from '../run';
import { filesHash } from '../pack';
import type { HostSession, PageFiles, PageHost } from './parts';
import { createSite, deleteSite, deploy, named, signedIn, site, teams, TOOL, type Team } from './netlify-tool';
import { slugId } from './slug';
import type { Online, ToolState } from './types';

// From https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/ in
// December 2026: a deploy takes 15 credits, and the free plan has 300 a month.
const FREE_DEPLOYS = 20;
const isFree = (t: Team | undefined) => !t?.type_name || /free|starter/i.test(t.type_name);

/** The files with Netlify's own two beside them: headers for every file, and one page for every address of an app. */
export function withRules(o: PageFiles): PageFiles['files'] {
  const files = new Map(o.files);
  // A site may bring its own headers.
  if (o.spa || !files.has('_headers')) files.set('_headers', Buffer.from(`/*\n${Object.entries(o.headers).map(([k, v]) => `  ${k}: ${v}\n`).join('')}`));
  if (o.spa) files.set('_redirects', Buffer.from('/* /index.html 200\n'));
  return files;
}

class NetlifySession implements HostSession {
  constructor(private record: Online, private team: string, private saved: () => Promise<void>) {}

  private async note(what: Record<string, string>): Promise<void> {
    Object.assign(this.record.made, what);
    await this.saved();
  }

  async publish(o: PageFiles, step: (text: string) => void): Promise<void> {
    step('Uploading the pages…');
    const { made, id } = this.record;
    // The name has a random part and was saved before it was made: one that is there was made by a try that stopped.
    let now = made.site ? await site(made.site) : await named(id);
    if (!now) {
      now = await createSite(this.team, id);
      if (now.name !== id) {
        await deleteSite(now.id);
        throw new ToolError(`Netlify gave the site another name than ${id}. It was deleted. Try again.`);
      }
    }
    if (made.site !== now.id) await this.note({ site: now.id });
    const files = withRules(o);
    const pages = filesHash(files);
    // Each deploy counts against the free plan: pages that are online as they are stay.
    if (made.deploy && now.published_deploy?.id === made.deploy && made.deployed === pages) return;
    await this.note({ deploy: await deploy(now.id, files), deployed: pages });
  }

  async remove(step: (text: string) => void): Promise<void> {
    const { made } = this.record;
    if (!made.site) return;
    step('Taking the pages down…');
    await deleteSite(made.site);
    for (const k of ['site', 'deploy', 'deployed']) delete made[k];
    await this.saved();
  }

  close(): void {}
}

export const netlify: PageHost = {
  id: 'netlify',
  name: 'Netlify',
  install: 'npm install -g netlify-cli',
  signIn: `${TOOL} login`,
  teamLabel: { label: 'Team', hint: 'Your Netlify team' },
  files: 'Anyone can download',
  fields: [],

  async state(): Promise<ToolState> {
    try {
      const account = await signedIn();
      return account ? { state: 'ready', account } : { state: 'signed-out', message: `Run ${this.signIn} in a terminal.` };
    } catch (e) {
      return { state: e instanceof ToolError ? e.kind : 'failed', message: (e as Error).message };
    }
  },

  teams: async () => (await teams()).map((t) => ({ id: t.slug, name: t.name })),
  newId: slugId,
  address: (id) => `https://${id}.netlify.app`,

  async plan(picked) {
    const all = await teams();
    const team = picked ? all.find((t) => t.slug === picked) : all[0];
    if (!team) throw new ToolError(picked ? 'This Netlify team is not in your account any more.' : 'Your Netlify account has no team yet. Open Netlify once to make one.');
    return {
      creates: [all.length > 1 ? `A site on Netlify, in the team ${team.name}` : 'A site on Netlify'],
      costs: [isFree(team)
        ? `Netlify’s free plan counts each update: about ${FREE_DEPLOYS} a month, shared by all your sites.`
        : `This Netlify team is on the plan ${team.type_name}: each update uses its credits, and more credits cost money.`],
      facts: isFree(team) ? ['When the month’s updates are used up, Netlify pauses all your sites until the next month. Sending notes alone does not count.'] : [],
    };
  },

  async open(record, picked, saved) {
    const now = await signedIn();
    if (!now) throw new ToolError(`Netlify is signed out. Run: ${TOOL} login`, 'signed-out');
    const { host } = record;
    if (host && host.account !== now) throw new ToolError(`This was put online as ${host.account}, and Netlify is signed in as ${now}. Sign in as ${host.account} with: ${TOOL} login`, 'signed-out');
    if (host) return new NetlifySession(record, host.team, saved);
    const team = picked ?? (await teams())[0]?.slug;
    if (!team) throw new ToolError('Your Netlify account has no team yet. Open Netlify once to make one.');
    record.host = { account: now, team };
    await saved();
    return new NetlifySession(record, team, saved);
  },

  page: (record) => `https://app.netlify.com/projects/${record.id}`,
};
