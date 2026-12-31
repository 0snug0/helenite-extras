// An app that brings its own Cloudflare Worker. Its wrangler.jsonc says what it is made of; this plugin finds those things
// by name in the account, makes what is missing, and puts the Worker online. It needs only Wrangler's own sign-in; an
// address in the user's own domain needs a token too (worker-domain.ts).
import fs from 'node:fs';
import path from 'node:path';
import { runLine, ToolError } from '../run';
import type { Services } from '../services';
import { FOUND, holds, MADE, notOurs } from './cloudflare-made';
import { LOCATION } from './cloudflare-session';
import { deleteWorker, OTHER_SIGN_INS, signedIn, StorageOff, Things } from './cloudflare-tool';
import type { Online, Plan, Provider, Session, ToolState } from './types';
import { readWorker, realSettings, secretNotes, type WorkerConfig } from './worker-config';
import { openDomain } from './worker-domain';

const dash = (account: string, page: string) => `https://dash.cloudflare.com/${account}${page}`;
const STORAGE_OFF = 'File storage (R2) is off in this account. Turn it on once. Cloudflare asks for a payment card.';
const BUILD_MS = 20 * 60_000;

interface There {
  /** The names of the Worker's secrets; null when there is no Worker. */
  secrets: string[] | null;
  databases: Map<string, string>;
  /** Null when file storage is off. */
  buckets: Set<string> | null;
}

/** What of the app is in the account already. Only reads. */
async function look(things: Things, w: WorkerConfig): Promise<There> {
  const secrets = await things.secrets();
  const databases = w.databases.length ? await things.databases() : new Map<string, string>();
  for (const d of w.databases) {
    if (d.id && d.id !== databases.get(d.name)) throw new ToolError(`wrangler.jsonc names the database ${d.name} with an id that is not its id in this account. Take database_id out, or pick the account it is in.`);
  }
  try {
    return { secrets, databases, buckets: w.buckets.length ? await things.buckets(w.buckets) : new Set() };
  } catch (e) {
    if (e instanceof StorageOff) return { secrets, databases, buckets: null };
    throw e;
  }
}

const databaseNames = (w: WorkerConfig) => [...new Set(w.databases.map((d) => d.name))];

class WorkerSession implements Session {
  // The app looks after its own data: no notes go along.
  notes: Session['notes'] = { list: async () => [], put: async () => {}, remove: async () => {} };
  private readonly things: Things;
  private config: WorkerConfig | null = null;
  private ids = new Map<string, string>();

  constructor(private record: Online, private saved: () => Promise<void>, private dir: string, private services: Services) {
    this.things = new Things(record.project, record.id);
  }

  private async note(what: string, value: string): Promise<void> {
    if (this.record.made[what]) return;
    this.record.made[what] = value;
    await this.saved();
  }

  /** A changed name would make a second Worker, or an empty database in place of the one in use. */
  private checkNames(w: WorkerConfig): void {
    const { id, at, made } = this.record;
    if (w.name !== id) throw new ToolError(`wrangler.jsonc now names the Worker ${w.name}, but ${id} is the one in this list. Change the name back, or remove ${id} from the list first.`);
    if (at === undefined) return;
    for (const [key, what, now] of [['d1:', 'database', databaseNames(w)], ['r2:', 'file storage', w.buckets]] as const) {
      const before = Object.keys(made).filter((k) => k.startsWith(key)).map((k) => k.slice(key.length));
      const gone = before.find((n) => !now.includes(n));
      const added = now.find((n) => !before.includes(n));
      if (gone && added) throw new ToolError(`wrangler.jsonc now names the ${what} ${added}, but ${gone} is the one online. With the new name the app would start empty. Change the name back.`);
    }
  }

  /** What was online with the app and is gone is not made again: an empty one would look like lost data. */
  private checkThere(w: WorkerConfig, there: There): void {
    if (!there.buckets) throw new ToolError(`${STORAGE_OFF} ${dash(this.record.project, '/r2/overview')}`);
    if (this.record.at === undefined) return;
    const { made } = this.record;
    const gone = [...databaseNames(w).filter((n) => made[`d1:${n}`] && !there.databases.has(n)).map((n) => `database ${n}`), ...w.buckets.filter((n) => made[`r2:${n}`] && !there.buckets!.has(n)).map((n) => `file storage ${n}`)];
    if (gone.length) throw new ToolError(`The ${gone.join(' and the ')} is not in this Cloudflare account any more. Deploy does not make an empty one in its place. To start again with an empty one, remove the app here and put it online again.`);
  }

  /** Builds, then makes what is missing. What could stop it is looked at before anything is run. */
  async prepare(_o: unknown, step: (text: string) => void): Promise<void> {
    step('Looking in your Cloudflare account…');
    const w = readWorker(this.dir);
    this.checkNames(w);
    const there = await look(this.things, w);
    this.checkThere(w, there);
    if (there.secrets) await this.note('worker', FOUND);
    if (w.build) {
      step('Building…');
      const cwd = path.join(w.dir, w.build.cwd);
      if (!fs.existsSync(cwd)) throw new ToolError(`The folder build.cwd names (${w.build.cwd}) is not there.`);
      await runLine(w.build.command, { cwd, without: OTHER_SIGN_INS, timeoutMs: BUILD_MS });
    }
    // The command can write any of it, so it is read and checked again.
    const now = (this.config = readWorker(this.dir));
    if (JSON.stringify([now.name, now.databases, now.buckets]) !== JSON.stringify([w.name, w.databases, w.buckets])) throw new ToolError('The build changed the names in wrangler.jsonc. Press Update to look at them again.');
    for (const p of [now.main, ...(now.pages ? [now.pages] : []), ...now.databases.flatMap((d) => d.migrations ?? [])]) {
      if (!fs.existsSync(path.join(now.dir, p))) throw new ToolError(`${p} is not there${w.build ? ' after the build' : ''}. wrangler.jsonc names it.`);
    }

    this.ids = there.databases;
    for (const name of databaseNames(now)) {
      if (!this.ids.has(name)) {
        step(`Making the database ${name}…`);
        await this.things.makeDatabase(name, LOCATION());
        await this.note(`d1:${name}`, MADE);
        this.ids = await this.things.databases();
        if (!this.ids.has(name)) throw new ToolError(`Cloudflare does not show the new database ${name} yet. Press Update in a minute.`);
      } else await this.note(`d1:${name}`, FOUND);
    }
    for (const name of now.buckets) {
      if (!there.buckets!.has(name)) {
        step(`Making the file storage ${name}…`);
        await this.things.makeBucket(name);
        await this.note(`r2:${name}`, MADE);
      } else await this.note(`r2:${name}`, FOUND);
    }
    const settings = this.settings();
    for (const d of now.databases) {
      if (!d.migrations) continue;
      step(`Bringing the database ${d.name} up to date…`);
      await this.things.migrate(d.name, settings);
    }
  }

  private settings(): Record<string, unknown> {
    return realSettings(this.config!, this.record.project, this.ids);
  }

  async publish(o: Parameters<Session['publish']>[0], step: (text: string) => void): Promise<void> {
    // Looks at the page files once more, which are refused when one looks like a secret.
    o.build(null);
    step('Uploading the Worker…');
    // Noted before it is there, so that Remove finds what a stopped try left.
    const isNew = !this.record.made.worker;
    await this.note('worker', MADE);
    try {
      this.record.url = await this.things.deploy(this.settings());
    } catch (e) {
      if (isNew && (await this.things.secrets().catch(() => [])) === null) {
        delete this.record.made.worker;
        await this.saved();
      }
      throw e;
    }
  }

  /** The user's own address first, then the Worker, and its secrets with it. Its data is never deleted. */
  async remove(step: (text: string) => void): Promise<void> {
    if (notOurs(this.record)) return;
    const { domain } = this.record;
    if (domain) {
      step(`Taking ${domain.host} off…`);
      await (await openDomain(this.services, this.record)).remove(domain.host);
      delete this.record.domain;
      await this.saved();
    }
    step('Deleting the Worker…');
    if ((await this.things.secrets()) !== null) await deleteWorker(this.record.project, this.record.id);
  }

  readonly secrets: NonNullable<Session['secrets']> = {
    list: async () => {
      const all = await this.things.secrets();
      // Wrangler would make an empty Worker to put a secret on.
      if (!all) throw new ToolError(`${this.record.id} is not online in this Cloudflare account any more.`);
      return all;
    },
    set: async (name, value) => (await this.secrets.list(), this.things.setSecret(name, value)),
    clear: async (name) => {
      if ((await this.secrets.list()).includes(name)) await this.things.clearSecret(name);
    },
  };

  async setPeople(): Promise<void> {}
  data = async (): Promise<Record<string, unknown>> => ({});
  close(): void {}
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Cloudflare, for an app with its own Worker. `base` is the provider it stands in for. */
export function cloudflareWorker(base: Pick<Provider, 'id' | 'name' | 'install' | 'signIn' | 'script' | 'pages'>, services: Services): Provider {
  return {
    ...base,
    kinds: ['worker'],
    form: {
      signIn: 'Decided by the app',
      emails: '',
      project: { label: 'Account', hint: 'Your Cloudflare account', pick: true },
      files: '',
      fields: [],
    },

    async state(): Promise<ToolState> {
      try {
        const who = await signedIn();
        return who ? { state: 'ready', account: who.email } : { state: 'signed-out', message: `Run ${base.signIn} in a terminal.` };
      } catch (e) {
        return { state: e instanceof ToolError ? e.kind : 'failed', message: (e as Error).message };
      }
    },

    projects: async () => (await signedIn())?.accounts ?? [],
    newId: (_source, dir) => readWorker(dir).name,
    // Known only once it is online: Wrangler says it.
    address: async () => '',

    async plan({ project, source, dir }): Promise<Plan> {
      const w = readWorker(dir);
      const account = (await signedIn())?.accounts.find((a) => a.id === project);
      if (!account) throw new ToolError('Wrangler is not signed in to this Cloudflare account any more.');
      const there = await look(new Things(project, w.name), w);
      const [found, creates]: [string[], string[]] = [[], []];
      const n = there.secrets?.length ?? 0;
      (there.secrets ? found : creates).push(`Worker ${w.name}${n ? `, with its ${plural(n, 'secret')}` : ''}`);
      for (const name of databaseNames(w)) (there.databases.has(name) ? found : creates).push(`Database ${name} (D1)`);
      for (const name of w.buckets) (there.buckets?.has(name) ? found : creates).push(`File storage ${name} (R2)`);
      return {
        project: account.name,
        found,
        creates,
        ...(there.secrets ? { takesOver: w.name } : {}),
        runs: w.build ? [{ command: w.build.command, folder: path.posix.join(source.folder, w.build.cwd) }] : [],
        costs: creates.length ? [`On the paid Workers plan${w.buckets.length ? ', and past the free amount of file storage' : ''}, use${w.buckets.length ? '' : ' above what it includes'} costs money. This plugin cannot see which plan you have.`] : [],
        facts: w.databases.flatMap((d) => (d.migrations ? [`Database changes from ${path.posix.join(d.migrations)} that ${d.name} does not have yet.`] : [])),
        first: there.buckets ? [] : [{ text: STORAGE_OFF, url: dash(project, '/r2/overview') }],
      };
    },

    async open(record, saved, dir) {
      const who = await signedIn();
      if (!who) throw new ToolError(`Wrangler is signed out. Run ${base.signIn} in a terminal.`, 'signed-out');
      if (!who.accounts.some((a) => a.id === record.project)) throw new ToolError(`Wrangler is signed in as ${who.email}, which does not reach the Cloudflare account ${record.id} is in. Sign in to that one with: ${base.signIn}`);
      return new WorkerSession(record, saved, dir, services);
    },

    leaves: (record) => [...holds(record).map((h) => `the ${h.what} ${h.name}`), ...(record.domain && record.domain.state !== 'adding' ? [`the certificate for ${record.domain.host}`] : [])],
    domain: (record) => openDomain(services, record),
    secretNotes: (dir) => secretNotes(readWorker(dir)),
  };
}
