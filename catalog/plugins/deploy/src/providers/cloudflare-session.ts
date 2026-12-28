// Work on one app on Cloudflare: a rule in Access, a D1 database and a Worker, all named after the app. Access is closed
// first, and an empty Worker is asked as a stranger before a note is sent.
import workerScript from 'page:cloudflare-worker.js';
import { ToolError } from '../run';
import type { Files } from '../pack';
import type { Services } from '../services';
import { MAX_TEXT, SCHEMA, SQL } from '../web/cloudflare-schema';
import type { CloudflareApi, Json } from './cloudflare-api';
import { checkDomain, detachDomain } from './cloudflare-domain';
import { D1, d1Notes } from './cloudflare-notes';
import { deleteWorker, deployWorker } from './cloudflare-tool';
import type { Online, Session, Setup } from './types';

type Step = (text: string) => void;
export const ONE_TIME_PIN = 'onetimepin';
export const LOCATION = (): string => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  if (/^(Europe|Africa)\//.test(zone)) return 'weur';
  if (/^Asia\//.test(zone)) return 'apac';
  if (/^(Australia|Pacific)\//.test(zone)) return 'oc';
  return /Los_Angeles|Vancouver|Denver|Phoenix|Tijuana|Seattle|Edmonton/.test(zone) ? 'wnam' : 'enam';
};

/** `team.cloudflareaccess.com`; null when Zero Trust is not set up in the account. */
export async function team(api: CloudflareApi): Promise<string | null> {
  try {
    return (await api.find<Json>('/access/organizations'))?.auth_domain || null;
  } catch (e) {
    if (/not.enabled/i.test((e as Error).message)) return null;
    throw e;
  }
}
export const oneTimePin = async (api: CloudflareApi): Promise<string | undefined> =>
  (await api.get<{ id: string; type: string }[]>('/access/identity_providers')).find((p) => p.type === ONE_TIME_PIN)?.id;

const include = (people: string[]) => people.map((email) => ({ email: { email: email.toLowerCase() } }));

export class CloudflareSession implements Session {
  private readonly host: string;
  private readonly domain: string | null;
  private readonly db: D1;
  readonly notes;
  /** What this run made, the last one first. */
  private undos: { what: string; run: () => Promise<void> }[] = [];

  constructor(private api: CloudflareApi, private services: Services, private record: Online, private saved: () => Promise<void>) {
    this.host = new URL(record.url).host;
    this.domain = record.extra?.domain ?? null;
    this.db = new D1(api, () => record.made.database ?? '');
    this.notes = d1Notes(this.db, record.account.toLowerCase());
  }

  private get accessName(): string {
    return `Helenite: ${this.record.id}`;
  }
  private async note(what: string, value: string): Promise<void> {
    this.record.made[what] = value;
    await this.saved();
  }
  private async forget(...what: string[]): Promise<void> {
    for (const w of what) delete this.record.made[w];
    await this.saved();
  }

  async prepare(o: Setup, step: Step): Promise<void> {
    const auth = await team(this.api);
    if (!auth) throw new ToolError('Zero Trust is not set up in this Cloudflare account yet. Set it up once, then try again.');
    step('Setting who can open it…');
    const isNew = await this.access(o.people, auth);
    step('Making the database…');
    await this.database();
    await this.db.rows(SCHEMA);
    await this.setPeople(o);
    await this.db.rows(SQL.setMeta, 'app', JSON.stringify({ name: o.name, settings: o.settings, ...o.access }));
    if (isNew || !this.record.made.worker) {
      step('Checking that it is closed…');
      await this.deploy(new Map([['index.html', Buffer.from('')]]) as Files, { spa: false, code: false });
    }
    await this.checkClosed(auth);
    for (const [key, value] of Object.entries(o.data)) {
      const text = JSON.stringify(value ?? null);
      if (Buffer.byteLength(text) > MAX_TEXT) throw new ToolError(`The app's saved data under "${key}" is too large to go online.`);
      // What people online saved since the last try is newer.
      await this.db.rows(SQL.addStore, key, text, this.record.account.toLowerCase(), Date.now());
    }
  }

  /** The rule in Access that lets only these people through. True when it was made now. */
  private async access(people: string[], auth: string): Promise<boolean> {
    const { made } = this.record;
    await this.note('team', `https://${auth}`);
    if (made.access && (await this.api.find(`/access/apps/${made.access}`))) return false;
    const there = (await this.api.get<Json[]>('/access/apps', { domain: this.host, exact: 'true' })).filter((a) => a.domain === this.host);
    const other = there.find((a) => a.name !== this.accessName);
    if (other) throw new ToolError(`Cloudflare Access already has a rule for ${this.host}, "${other.name}", that this plugin did not make. Use another address.`);
    let app = there[0];
    if (!app) {
      let pin = await oneTimePin(this.api);
      if (!pin) {
        pin = (await this.api.post<{ id: string }>('/access/identity_providers', { name: 'One-time PIN login', type: ONE_TIME_PIN, config: {} })).id;
        const id = pin;
        this.undos.unshift({ what: 'the sign-in by code', run: async () => (await this.api.remove(`/access/identity_providers/${id}`), this.forget('pin')) });
        await this.note('pin', id);
      }
      app = await this.api.post<Json>('/access/apps', {
        type: 'self_hosted',
        name: this.accessName,
        domain: this.host,
        session_duration: '168h',
        allowed_idps: [pin],
        auto_redirect_to_identity: true,
        app_launcher_visible: false,
        http_only_cookie_attribute: true,
        same_site_cookie_attribute: 'lax',
        policies: [{ name: 'People', decision: 'allow', include: include(people) }],
      });
    }
    const { id } = app;
    this.undos.unshift({ what: 'the rule in Access', run: async () => (await this.api.remove(`/access/apps/${id}`), this.forget('access', 'aud')) });
    made.aud = app.aud;
    await this.note('access', id);
    return true;
  }

  private async database(): Promise<void> {
    if (this.record.made.database) return;
    const name = this.record.id;
    // The name has a random part: one that is there was made by a try that stopped.
    const there = (await this.api.get<{ uuid: string; name: string }[]>('/d1/database', { name })).find((d) => d.name === name);
    const id = there?.uuid ?? (await this.api.post<{ uuid: string }>('/d1/database', { name, primary_location_hint: LOCATION() })).uuid;
    this.undos.unshift({ what: 'the database', run: async () => (await this.api.remove(`/d1/database/${id}`), this.forget('database')) });
    await this.note('database', id);
  }

  private async deploy(files: Files, o: { spa: boolean; code: boolean }): Promise<void> {
    const { made, id, project, source } = this.record;
    if (this.domain) await checkDomain(this.api, project, this.domain, made.worker ?? null);
    if (!made.worker) {
      this.undos.unshift({ what: 'the Worker', run: () => this.takeDown() });
      await this.note('worker', id);
    }
    const app = source.kind === 'app' ? { script: workerScript, database: made.database!, team: made.team!, aud: made.aud!, code: o.code } : null;
    await deployWorker({ account: project, name: id, domain: this.domain, files, spa: o.spa, app });
  }

  /** Asks for the page as a stranger, until Access sends them to its sign-in. A new address takes a while to work. */
  private async checkClosed(auth: string): Promise<void> {
    let last = '';
    for (let turn = 0; turn < 30; turn++) {
      if (turn) await this.services.sleep(10_000);
      try {
        const a = await this.services.ask(this.record.url);
        if (a.status >= 300 && a.status < 400 && a.location && new URL(a.location, this.record.url).host === auth) return;
        if (a.status >= 200 && a.status < 300) throw new ToolError(`${this.record.url} answers someone who is not signed in. No notes were sent.`);
        last = `it answered ${a.status}`;
      } catch (e) {
        if (e instanceof ToolError) throw e;
        last = (e as Error).message;
      }
    }
    throw new ToolError(`Could not check that ${this.record.url} refuses strangers (${last}). No notes were sent. Try again in a few minutes.`);
  }

  /** The Worker's own list counts at once. With no one on it, Access's rule can stay: a rule for nobody is not allowed. */
  async setPeople(o: Pick<Setup, 'people' | 'access'>): Promise<void> {
    const people = o.people.map((p) => p.toLowerCase());
    await this.db.rows(SQL.setMeta, 'people', JSON.stringify(people));
    if (!people.length) return;
    const at = `/access/apps/${this.record.made.access}`;
    const policy = (await this.api.get<Json>(at)).policies?.[0]?.id;
    if (!policy) throw new ToolError('The rule in Cloudflare Access has no list of people any more. Press Update.');
    await this.api.put(`${at}/policies/${policy}`, { name: 'People', decision: 'allow', include: include(people) });
  }

  async data(): Promise<Record<string, unknown>> {
    return Object.fromEntries((await this.db.all<{ name: string; value: string }>('store', 'name', 'value')).map((r) => [r.name, JSON.parse(r.value)]));
  }

  async publish(o: Parameters<Session['publish']>[0], step: Step): Promise<void> {
    step('Uploading the pages…');
    await this.deploy(o.build(this.record.source.kind === 'app' ? {} : null), o);
  }

  private async takeDown(): Promise<void> {
    const { id, project } = this.record;
    if (this.domain) await detachDomain(this.api, this.domain, id);
    if (await this.api.find(`/workers/scripts/${id}/settings`)) await deleteWorker(project, id);
    await this.forget('worker');
  }

  /** The pages first and the rule in Access last, so that nothing is open in between. */
  async remove(step: Step): Promise<void> {
    const { made } = this.record;
    if (made.worker) {
      step('Taking the pages down…');
      await this.takeDown();
    }
    if (made.database) {
      step('Deleting the online copy…');
      await this.api.remove(`/d1/database/${made.database}`);
      await this.forget('database');
    }
    if (made.access) {
      await this.api.remove(`/access/apps/${made.access}`);
      await this.forget('access', 'aud');
    }
  }

  async undo(): Promise<void> {
    const left: string[] = [];
    for (const u of this.undos) await u.run().catch((e) => left.push(`${u.what} (${(e as Error).message})`));
    this.undos = [];
    if (left.length) throw new Error(`${left.join(', ')}.`);
  }

  close(): void {}
}
