// Firebase: the pages on Hosting, notes and saved data in Firestore, sign-in with Google.
import fs from 'node:fs';
import path from 'node:path';
import script from 'page:firebase.js';
import { hash } from '../local';
import { writeFiles } from '../pack';
import { ToolError } from '../run';
import type { OnlineNote } from '../sync';
import { FirebaseTool, signedIn, str, strs, TOOL, type Doc } from './firebase-tool';
import { DATABASE, MAX_TEXT, RULES, RULES_VERSION } from './firebase-rules';
import { slugId } from './slug';
import type { Online, Plan, Provider, Session, Setup } from './types';

const WEB_APP = 'Helenite apps';
const FIRESTORE = 'https://firestore.googleapis.com/v1';
const IDENTITY = 'https://identitytoolkit.googleapis.com/v1';
const CONSOLE = 'https://console.firebase.google.com/project';

interface Database {
  name: string;
  locationId?: string;
  freeTier?: boolean;
}
const isOurs = (d: Database) => d.name.endsWith(`/databases/${DATABASE}`);

/** Where a new database goes. It cannot be moved later. */
function region(): { id: string; name: string } {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  return /^(Europe|Africa)\//.test(zone) ? { id: 'eur3', name: 'Europe' } : { id: 'nam5', name: 'the United States' };
}

/** A new project has not turned its database on yet, which reads as an error. */
async function databases(tool: FirebaseTool): Promise<Database[]> {
  try {
    return (await tool.command<Database[] | undefined>(['firestore:databases:list'])) ?? [];
  } catch (e) {
    if (/has not been used|SERVICE_DISABLED|is disabled/i.test((e as Error).message)) return [];
    throw e;
  }
}

class FirebaseSession implements Session {
  private readonly docs: string;
  private readonly app: string;

  constructor(private tool: FirebaseTool, private record: Online, private saved: () => Promise<void>) {
    this.docs = `projects/${record.project}/databases/${DATABASE}/documents`;
    this.app = `${this.docs}/apps/${record.id}`;
  }

  private async note(what: string, value: string): Promise<void> {
    this.record.made[what] = value;
    await this.saved();
  }

  async prepare(o: Setup, step: (text: string) => void): Promise<void> {
    step('Making the database…');
    const marker = `${this.docs}/helenite/deploy`;
    if (!(await databases(this.tool)).some(isOurs)) {
      await this.note('database', DATABASE);
    } else {
      const made = await this.tool.getDoc(marker);
      if (!made && !this.record.made.database) throw new ToolError(`This project has a database named ${DATABASE} that this plugin did not make. Pick another project.`);
      if (Number(made?.fields.rules?.integerValue ?? 0) > RULES_VERSION) throw new ToolError('A newer version of this plugin looks after this project. Update the plugin first.');
    }
    step('Setting who can open it…');
    this.tool.write('firestore.rules', RULES);
    // This also makes a database that is not there. `firestore:databases:create` cannot in a new project, where Firestore is
    // still off: only a deploy turns it on.
    this.tool.write('firebase.json', JSON.stringify({ firestore: [{ database: DATABASE, location: region().id, rules: 'firestore.rules' }] }));
    await this.tool.settled(['deploy', '--only', 'firestore:rules'], () => step('Waiting for Google to get the project ready…'));
    await this.tool.putDoc(marker, { rules: { integerValue: String(RULES_VERSION) } });
    await this.setPeople(o);
    await this.tool.putDoc(`${this.app}/config/app`, { name: str(o.name), settings: str(JSON.stringify(o.settings)), read: str(o.access.read), write: str(o.access.write) });
    await this.checkClosed();
    for (const [key, value] of Object.entries(o.data)) {
      const text = JSON.stringify(value ?? null);
      if (Buffer.byteLength(text) > MAX_TEXT) throw new ToolError(`The app's saved data under "${key}" is too large for Firebase.`);
      // What people online saved since the last try is newer.
      if (!(await this.tool.getDoc(`${this.app}/store/${hash(key)}`))) await this.tool.putDoc(`${this.app}/store/${hash(key)}`, { key: str(key), value: str(text), ...this.stamp() }, null);
    }
  }

  private stamp() {
    return { by: str(this.record.account.toLowerCase()), at: { timestampValue: new Date().toISOString() } };
  }

  /** Asks for the app's own document as a stranger. Any answer but a refusal stops everything before a note is sent. */
  private async checkClosed(): Promise<void> {
    const res = await fetch(`${FIRESTORE}/${this.app}/config/app`, { cache: 'no-store' });
    if (res.status === 401 || res.status === 403) return;
    throw new ToolError(res.ok ? 'The database answers someone who is not signed in. No notes were sent.' : `Could not check that the database refuses strangers (it answered ${res.status}). No notes were sent. Try again in a minute.`);
  }

  async setPeople(o: Pick<Setup, 'people' | 'access'>): Promise<void> {
    await this.tool.putDoc(this.app, { people: strs(o.people.map((p) => p.toLowerCase())), read: str(o.access.read), write: str(o.access.write) });
  }

  readonly notes = {
    list: async (): Promise<OnlineNote[]> =>
      (await this.tool.listDocs(this.app, 'notes')).map((d: Doc) => {
        const path = d.fields?.path?.stringValue;
        if (typeof path !== 'string' || typeof d.updateTime !== 'string') throw new ToolError('A note online cannot be read.');
        return { path, text: d.fields.text?.stringValue ?? '', readable: d.fields.readable?.booleanValue === true, version: d.updateTime, by: d.fields.by?.stringValue };
      }),
    put: async (n: { path: string; text: string; readable: boolean }, version: string | null): Promise<void> => {
      if (Buffer.byteLength(n.text) > MAX_TEXT) throw new ToolError(`${n.path} is too large for Firebase, which takes notes up to 900 KB.`);
      await this.tool.putDoc(`${this.app}/notes/${hash(n.path)}`, { path: str(n.path), text: str(n.text), readable: { booleanValue: n.readable }, ...this.stamp() }, version);
    },
    remove: (path: string, version: string) => this.tool.deleteDoc(`${this.app}/notes/${hash(path)}`, version),
  };

  async data(): Promise<Record<string, unknown>> {
    return Object.fromEntries((await this.tool.listDocs(this.app, 'store')).map((d) => [d.fields.key.stringValue, JSON.parse(d.fields.value.stringValue)]));
  }

  /** The web app that gives a page its public key. One serves every app of the project. */
  private async webConfig(): Promise<Record<string, string>> {
    const apps = (await this.tool.command<{ appId: string; displayName?: string }[] | undefined>(['apps:list', 'WEB'])) ?? [];
    const appId = apps.find((a) => a.displayName === WEB_APP)?.appId ?? (await this.tool.command<{ appId: string }>(['apps:create', 'WEB', WEB_APP])).appId;
    await this.note('webApp', appId);
    const { sdkConfig } = await this.tool.command<{ sdkConfig?: Record<string, string> }>(['apps:sdkconfig', 'WEB', appId]);
    if (!sdkConfig?.apiKey || !sdkConfig.authDomain) throw new ToolError('Firebase did not give the settings of its web app. Try again in a minute.');
    const { apiKey, authDomain, projectId } = sdkConfig;
    return { apiKey, authDomain, projectId: projectId ?? this.record.project, appId };
  }

  private async googleIsOn(web: Record<string, string>): Promise<boolean> {
    const res = await fetch(`${IDENTITY}/accounts:createAuthUri?key=${encodeURIComponent(web.apiKey!)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ providerId: 'google.com', continueUri: `https://${web.authDomain}/__/auth/handler` }),
    });
    const said = await res.json().catch(() => ({}));
    if (said.authUri) return true;
    const message = String(said.error?.message ?? res.status);
    if (/OPERATION_NOT_ALLOWED|CONFIGURATION_NOT_FOUND/.test(message)) return false;
    throw new ToolError(`Could not check that Google sign-in is on: ${message}`);
  }

  /** Turned on only when it is off: a project's own sign-in settings are left as they are. */
  private async googleSignIn(web: Record<string, string>): Promise<void> {
    if (await this.googleIsOn(web)) return;
    this.tool.write('firebase.json', JSON.stringify({ auth: { providers: { googleSignIn: { oAuthBrandDisplayName: WEB_APP, supportEmail: this.record.account } } } }));
    await this.tool.command(['deploy', '--only', 'auth']);
    if (!(await this.googleIsOn(web))) throw new ToolError(`Google sign-in is still off. Turn it on at ${CONSOLE}/${this.record.project}/authentication/providers, then try again.`);
    await this.note('googleSignIn', 'on');
  }

  /** Firebase signs people in only on addresses the project lists. Its tool cannot add one. */
  private async checkAddress(web: Record<string, string>): Promise<void> {
    const host = `${this.record.id}.web.app`;
    const res = await fetch(`${IDENTITY}/projects?key=${encodeURIComponent(web.apiKey!)}`).catch(() => null);
    const said = res?.ok ? await res.json().catch(() => null) : null;
    if (Array.isArray(said?.authorizedDomains) && said.authorizedDomains.includes(host)) delete this.record.todo;
    else this.record.todo = { text: `People cannot sign in yet. Add ${host} under Authorized domains.`, url: `${CONSOLE}/${this.record.project}/authentication/settings` };
    await this.saved();
  }

  async publish(o: Parameters<Session['publish']>[0], step: (text: string) => void): Promise<void> {
    const isApp = this.record.source.kind === 'app';
    let web: Record<string, string> | null = null;
    if (isApp) {
      step('Turning on Google sign-in…');
      web = await this.webConfig();
      await this.googleSignIn(web);
    }
    step('Uploading the pages…');
    const files = o.build(web && { database: DATABASE, firebase: web });
    if (!this.record.made.site) {
      const sites = (await this.tool.command<{ sites?: { name: string }[] }>(['hosting:sites:list']))?.sites ?? [];
      // The name has a random part and was saved before it was made: one that is there was made by a try that stopped.
      if (!sites.some((s) => s.name.endsWith(`/sites/${this.record.id}`))) await this.tool.command(['hosting:sites:create', this.record.id]);
      await this.note('site', this.record.id);
    }
    const dir = path.join(this.tool.dir, 'public');
    fs.rmSync(dir, { recursive: true, force: true });
    writeFiles(dir, files);
    this.tool.write('firebase.json', JSON.stringify({ hosting: { site: this.record.id, public: 'public', ignore: [], headers: [{ source: '**', headers: pageHeaders(web, o.code) }], ...(o.spa ? { rewrites: [{ source: '**', destination: '/index.html' }] } : {}) } }));
    await this.tool.command(['deploy', '--only', 'hosting'], 600_000);
    if (web) await this.checkAddress(web);
  }

  async remove(step: (text: string) => void): Promise<void> {
    if (this.record.made.site) {
      step('Taking the pages down…');
      const sites = (await this.tool.command<{ sites?: { name: string }[] }>(['hosting:sites:list']))?.sites ?? [];
      if (sites.some((s) => s.name.endsWith(`/sites/${this.record.id}`))) await this.tool.command(['hosting:sites:delete', this.record.id, '--force']);
      delete this.record.made.site;
      await this.saved();
    }
    if (this.record.source.kind !== 'app' || !(await databases(this.tool)).some(isOurs)) return;
    step('Deleting the online copy…');
    for (const collection of ['notes', 'store', 'config']) for (const d of await this.tool.listDocs(this.app, collection)) await this.tool.deleteDoc(d.name);
    await this.tool.deleteDoc(this.app);
    // The database goes with its last app, when the marker says this plugin made it.
    if ((await this.tool.getDoc(`${this.docs}/helenite/deploy`)) && !(await this.tool.listDocs(this.docs, 'apps')).length) await this.tool.command(['firestore:databases:delete', DATABASE, '--force']);
  }

  close(): void {
    this.tool.close();
  }
}

/** A page may load only its own files, and speak only to Google's sign-in and its own database. */
export function pageHeaders(web: Record<string, string> | null, code: boolean): { key: string; value: string }[] {
  const nosniff = { key: 'X-Content-Type-Options', value: 'nosniff' };
  if (!web) return [nosniff];
  const csp = [
    "default-src 'self'",
    `script-src 'self' https://apis.google.com${code ? ' blob:' : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://apis.google.com",
    `frame-src https://${web.authDomain}`,
    "form-action 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
  return [{ key: 'Content-Security-Policy', value: csp }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, nosniff];
}

export const firebase: Provider = {
  id: 'firebase',
  name: 'Firebase',
  kinds: ['app', 'site'],
  install: 'npm install -g firebase-tools',
  signIn: `${TOOL} login`,
  script,
  form: {
    signIn: 'They sign in with Google', method: 'Google',
    emails: 'Their Google emails',
    project: { label: 'Project', hint: 'Your Firebase project' },
    files: 'Anyone can download',
    fields: [],
  },

  async state() {
    try {
      const account = await signedIn();
      return account ? { state: 'ready', account } : { state: 'signed-out', message: `Run ${this.signIn} in a terminal.` };
    } catch (e) {
      const kind = e instanceof ToolError ? e.kind : 'failed';
      return { state: kind, message: (e as Error).message };
    }
  },

  async projects(account) {
    const tool = new FirebaseTool(account, null);
    try {
      const all = (await tool.command<{ projectId: string; displayName?: string }[] | undefined>(['projects:list'])) ?? [];
      return all.map((p) => ({ id: p.projectId, name: p.displayName || p.projectId }));
    } finally {
      tool.close();
    }
  },

  newProject: {
    check: (id) => (/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(id) ? null : 'Use 6 to 30 lower-case letters, digits and hyphens, starting with a letter.'),
    async create(account, id) {
      const tool = new FirebaseTool(account, null);
      try {
        await tool.command(['projects:create', id, '--display-name', id], 300_000);
        return id;
      } finally {
        tool.close();
      }
    },
  },

  /** At most 30 characters, and no one else's. */
  newId: slugId,
  address: async ({ id }) => `https://${id}.web.app`,
  pages: (record) => [{ name: 'Firebase', url: `${CONSOLE}/${record.project}/hosting/sites` }],

  async plan({ account, project, newProject, source }): Promise<Plan> {
    const isApp = source.kind === 'app';
    const creates = [...(newProject ? [`The Firebase project ${project}`] : []), 'A web address of its own, on Firebase Hosting'];
    const costs: string[] = [];
    const facts: string[] = [];
    const makes = `A database in ${region().name}, for the notes and saved data. It cannot be moved later`;
    if (newProject) return { creates: isApp ? [...creates, makes, 'Google sign-in for the project'] : creates, costs, facts: ['A new project has no billing, so it cannot cost money.'] };
    const tool = new FirebaseTool(account, project);
    try {
      const bills = await tool.bills();
      if (bills) costs.push('Billing is on in this project: use above Firebase’s free amounts costs money.');
      else facts.push('Firebase’s tool reports no billing in this project.');
      if (isApp) {
        const all = await databases(tool);
        const ours = all.find(isOurs);
        if (!ours) {
          creates.push(makes);
          if (all.length) costs.push(`This project already has a database, and Firebase gives one free database per project. ${bills ? 'All use of the new one costs money.' : 'Firebase may refuse a second one.'} Another project avoids this.`);
        } else if (ours.freeTier === false && bills) costs.push('The database for your apps is not the free one of this project: all its use costs money.');
        creates.push('Google sign-in for the project, if it is off');
      }
      return { creates, costs, facts };
    } finally {
      tool.close();
    }
  },

  async open(record, saved) {
    const now = await signedIn();
    if (!now) throw new ToolError(`Firebase is signed out. Run: ${TOOL} login`, 'signed-out');
    if (now !== record.account) throw new ToolError(`This was put online as ${record.account}, and Firebase is signed in as ${now}. Run: ${TOOL} login:use ${record.account}`, 'signed-out');
    return new FirebaseSession(new FirebaseTool(record.account, record.project), record, saved);
  },

  leaves: (record) => [
    ...(record.made.webApp ? [`the web app “${WEB_APP}”`] : []),
    ...(record.made.googleSignIn ? ['Google sign-in'] : []),
    ...(record.made.project ? [`the project ${record.project}`] : []),
  ],
};
