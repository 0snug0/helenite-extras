// Supabase: notes and saved data in its Postgres, sign-in with Google. The pages go on another host (pair.ts).
import script from 'page:supabase.js';
import { ToolError } from '../run';
import type { Services } from '../services';
import { Moved, type OnlineNote, type Put } from '../sync';
import type { DataProvider, DataSession, PageData } from './parts';
import * as rules from './supabase-schema';
import { createProject, OldTool, projects, publishableKey, region, signedIn, sql, TOOL } from './supabase-tool';
import type { Online, Setup, ToolState } from './types';

const dash = (ref: string, page = '') => `https://supabase.com/dashboard/project/${ref}${page}`;
const base = (ref: string) => `https://${ref}.supabase.co`;
/** One answer of the tool, in bytes of text. */
const AT_ONCE = 1_000_000;
const WAIT = 5_000;

/** What the rules said no to, in words. */
function said(e: unknown): Error {
  const { message } = e as Error;
  if (message.includes(rules.SAYS.moved)) return new Moved('A note changed online.');
  if (message.includes(rules.SAYS.newer)) return new ToolError('A newer version of this plugin looks after this project. Update the plugin first.');
  if (message.includes(rules.SAYS.taken)) return new ToolError('This project has tables named helenite_… that this plugin did not make. Pick another project.');
  return e as Error;
}

export class SupabaseSession implements DataSession {
  private readonly ref: string;
  private key: Promise<string> | null = null;

  constructor(private services: Pick<Services, 'ask' | 'sleep'>, private record: Online, private saved: () => Promise<void>) {
    this.ref = record.project;
  }

  private async run<T>(text: string): Promise<T[]> {
    try {
      return await sql<T>(this.ref, text);
    } catch (e) {
      throw said(e);
    }
  }

  private publicKey(): Promise<string> {
    return (this.key ??= publishableKey(this.ref));
  }

  /** A new project takes a few minutes to start; one that slept has to be woken in Supabase. */
  private async awake(step: (text: string) => void): Promise<void> {
    for (let tries = 0; ; tries++) {
      const now = (await projects()).find((p) => p.id === this.ref);
      if (!now) throw new ToolError(`The project ${this.ref} is not in your Supabase account any more.`);
      if (!now.status || now.status === 'ACTIVE_HEALTHY') return;
      if (/^(INACTIVE|PAUSING|PAUSE_FAILED)$/.test(now.status)) throw new ToolError(`The Supabase project ${now.name} is paused. Resume it at ${dash(this.ref)}, then try again.`);
      if (tries >= 60) throw new ToolError(`The Supabase project ${now.name} is not ready yet (${now.status}). Try again in a few minutes.`);
      step('Waiting for the project to start…');
      await this.services.sleep(WAIT);
    }
  }

  async prepare(o: Setup, step: (text: string) => void): Promise<void> {
    step('Looking at the project…');
    await this.awake(step);
    step('Making the tables…');
    await this.run(rules.SETUP);
    this.record.made.tables = 'yes';
    await this.saved();
    step('Checking that strangers are refused…');
    await this.checkClosed();
    step('Setting who can open it…');
    await this.setPeople(o);
    await this.run(rules.setApp(this.record.id, { name: o.name, settings: o.settings, ...o.access }));
    const items = Object.entries(o.data).map(([name, value]) => ({ name, value: JSON.stringify(value ?? null) }));
    for (const i of items) if (Buffer.byteLength(i.value) > rules.MAX_TEXT) throw new ToolError(`The app's saved data under "${i.name}" is too large to go online.`);
    for (let from = 0; from < items.length; ) {
      let to = from + 1;
      for (let sum = items[from]!.value.length; to < items.length && (sum += items[to]!.value.length) <= AT_ONCE; ) to++;
      await this.run(rules.addStore(this.record.id, this.author, items.slice(from, to)));
      from = to;
    }
  }

  private get author(): string {
    return this.record.account.toLowerCase();
  }

  /** Asks for every table as a stranger: with the key each page carries, and no sign-in. Any answer but a refusal stops everything before a note is sent. */
  private async checkClosed(): Promise<void> {
    const key = await this.publicKey();
    for (const table of ['helenite_notes', 'helenite_store', 'helenite_apps']) {
      for (let tries = 0; ; tries++) {
        const { status, text } = await this.services.ask(`${base(this.ref)}/rest/v1/${table}?select=*&limit=1`, { apikey: key });
        if (status >= 200 && status < 300) throw new ToolError('The database answers someone who is not signed in. No notes were sent.');
        // Postgres's own code for a missing right. Any other refusal could be about the key.
        if ((status === 401 || status === 403) && text.includes('"42501"')) break;
        // The new tables show up in the web API a moment after they are made.
        if (tries >= 15) throw new ToolError(`Could not check that the database refuses strangers (it answered ${status}). No notes were sent. Check that the Data API is on for the schema "public" at ${dash(this.ref, '/settings/api')}, then try again.`);
        await this.services.sleep(2_000);
      }
    }
  }

  async setPeople(o: Pick<Setup, 'people' | 'access'>): Promise<void> {
    await this.run(rules.setPeople(this.record.id, o.people.map((p) => p.toLowerCase()), { read: o.access.read, write: o.access.write }));
  }

  /** A whole table of the app, in parts by size. */
  private async all<T>(table: 'helenite_notes' | 'helenite_store'): Promise<T[]> {
    const read = async <R>(text: string): Promise<R[]> => JSON.parse((await this.run<{ v: string }>(text))[0]?.v ?? '[]');
    const sizes = await read<[string, number]>(rules.sizes(table, this.record.id));
    const out: T[] = [];
    for (let from = 0; from < sizes.length; ) {
      let to = from;
      for (let sum = sizes[from]![1]; to + 1 < sizes.length && sum + sizes[to + 1]![1] <= AT_ONCE; ) sum += sizes[++to]![1];
      out.push(...(await read<T>(rules.rows(table, this.record.id, sizes[from]![0], sizes[to]![0]))));
      from = to + 1;
    }
    return out;
  }

  readonly notes = {
    list: async (): Promise<OnlineNote[]> =>
      (await this.all<OnlineNote & { author: string }>('helenite_notes')).map((n) => ({ path: n.path, text: n.text, readable: n.readable, version: n.version, by: n.author })),
    put: (note: Put['note'], version: string | null): Promise<void> => this.notes.putAll([{ note, version }]),
    putAll: async (all: Put[]): Promise<void> => {
      for (const { note } of all) {
        if (Buffer.byteLength(note.text) > rules.MAX_TEXT) throw new ToolError(`${note.path} is too large to go online: a note can be 900 KB.`);
        if (note.text.includes('\0') || /\p{Surrogate}/u.test(note.text)) throw new ToolError(`${note.path} has a character that Postgres cannot keep.`);
      }
      await this.run(rules.putNotes(this.record.id, this.author, all.map(({ note, version }) => ({ path: note.path, text: note.text, version }))));
    },
    remove: async (path: string, version: string): Promise<void> => void (await this.run(rules.removeNote(this.record.id, path, version))),
  };

  async data(): Promise<Record<string, unknown>> {
    return Object.fromEntries((await this.all<{ name: string; value: string }>('helenite_store')).map((d) => [d.name, JSON.parse(d.value)]));
  }

  async pageData(): Promise<PageData> {
    return { page: { supabase: { url: base(this.ref), key: await this.publicKey() } }, connect: [base(this.ref)] };
  }

  /** Google sign-in and the app's address are set in Supabase by the user, as they need the user's own Google client. */
  async look(): Promise<void> {
    const left = await signIn(this.services, this.ref, await this.publicKey(), `${this.record.url}/`);
    if (left) this.record.todo = { text: `People cannot sign in yet. ${left.text}`, url: left.url };
    else delete this.record.todo;
    await this.saved();
  }

  async remove(step: (text: string) => void): Promise<void> {
    if (!this.record.made.tables) return;
    step('Deleting the online copy…');
    await this.run(rules.removeApp(this.record.id));
    delete this.record.made.tables;
    await this.saved();
  }

  close(): void {}
}

/** What is left to do before people can sign in, or null. */
async function signIn({ ask }: Pick<Services, 'ask'>, ref: string, key: string, address: string): Promise<{ text: string; url: string } | null> {
  const settings = await ask(`${base(ref)}/auth/v1/settings`, { apikey: key });
  let on: { external?: { google?: boolean }; disable_signup?: boolean };
  try {
    on = JSON.parse(settings.text);
  } catch {
    on = {};
  }
  if (settings.status !== 200 || !on.external) throw new ToolError(`Could not check sign-in in Supabase (it answered ${settings.status}). Try again in a minute.`);
  if (!on.external.google) {
    return { text: `Turn on Google in Supabase with a Google client of your own. In Google, give that client the redirect address ${base(ref)}/auth/v1/callback. Then add ${address} to Supabase’s Redirect URLs.`, url: dash(ref, '/auth/providers?provider=Google') };
  }
  if (on.disable_signup) return { text: 'Allow new users to sign up in Supabase. Only the people you name can open the app.', url: dash(ref, '/auth/providers') };
  // An address on the list is where Supabase sends back to, also with a wrong link; any other goes to the project's own site.
  const back = await ask(`${base(ref)}/auth/v1/verify?type=signup&token=none&redirect_to=${encodeURIComponent(address)}`, { apikey: key });
  if (back.status < 300 || back.status >= 400 || !back.location) throw new ToolError(`Could not check the app’s address in Supabase (it answered ${back.status}). Try again in a minute.`);
  return new URL(back.location).origin === new URL(address).origin ? null : { text: `Add ${address} to the Redirect URLs in Supabase.`, url: dash(ref, '/auth/url-configuration') };
}

export const supabase = (services: Services): DataProvider => ({
  id: 'supabase',
  name: 'Supabase',
  install: 'brew install supabase/tap/supabase',
  signIn: `${TOOL} login`,
  script,
  form: { signIn: 'They sign in with Google', method: 'Google', emails: 'Their Google emails', project: { label: 'Project', hint: 'Your Supabase project' }, fields: [] },

  async state(): Promise<ToolState> {
    try {
      const account = await signedIn();
      return account ? { state: 'ready', account } : { state: 'signed-out', message: `Run ${this.signIn} in a terminal.` };
    } catch (e) {
      if (e instanceof OldTool) return { state: 'missing', message: e.message, what: 'Supabase tool is too old', command: `brew upgrade ${TOOL}`, title: 'Update it from a terminal' };
      return { state: e instanceof ToolError ? e.kind : 'failed', message: (e as Error).message };
    }
  },

  projects: async () => (await projects()).map(({ id, name }) => ({ id, name })),
  newProject: {
    check: (name) => (/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(name) ? null : 'Use 6 to 30 lower-case letters, digits and hyphens, starting with a letter.'),
    create: (_account, name) => createProject(name),
  },

  async plan({ account, project, newProject }) {
    const all = await projects();
    const pauses = 'A free Supabase project pauses after a week without use.';
    const facts = [`You open it with the Google account ${account}.`];
    const google = 'Turn on Google sign-in in Supabase and add the app’s address';
    if (newProject) {
      if (all.some((p) => p.name === project)) throw new ToolError(`You have a Supabase project named ${project}. Pick it in the list.`);
      return {
        creates: [`The Supabase project ${project}, in ${region().name}. It cannot be moved later`, 'Tables with row security in that project'],
        costs: [pauses, 'On a paid Supabase plan, each project adds to your monthly bill. This plugin cannot see which plan you have.'],
        facts,
        after: [google],
        project,
      };
    }
    const now = all.find((p) => p.id === project);
    if (!now) throw new ToolError('This Supabase project is not in your account any more.');
    const asleep = !!now.status && /^(INACTIVE|PAUSING|PAUSE_FAILED)$/.test(now.status);
    const left = asleep ? undefined : await publishableKey(project).then((key) => signIn(services, project, key, 'https://helenite.invalid/')).catch(() => undefined);
    return {
      creates: [`Tables with row security in the project ${now.name}`],
      costs: [pauses],
      facts,
      after: [left && /Redirect URLs in/.test(left.text) ? 'Add the app’s address in Supabase. Google sign-in is already on' : google],
      project: now.name,
      ...(asleep ? { first: [{ text: `The project ${now.name} is paused. Resume it in Supabase.`, url: dash(project) }] } : {}),
    };
  },

  async open(record, saved) {
    const now = await signedIn();
    if (!now) throw new ToolError(`Supabase is signed out. Run: ${TOOL} login`, 'signed-out');
    if (now !== record.account) throw new ToolError(`This was put online as ${record.account}, and Supabase is signed in as ${now}. Sign in as ${record.account} with: ${TOOL} login`, 'signed-out');
    return new SupabaseSession(services, record, saved);
  },

  page: (record) => dash(record.project),
  leaves: (record) => [
    'the accounts of people who signed in',
    'what you set up for sign-in',
    ...(record.made.project ? [`the project ${record.project}`] : []),
  ],
});
