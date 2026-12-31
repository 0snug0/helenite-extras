// The order of work, the same for every provider: check, put online, update, change who can open it, remove.
import fs from 'node:fs';
import path from 'node:path';
import helenite from 'page:helenite.css';
import { hash, projectNotes } from './local';
import { access, appFiles, appPage, executables, filesHash, iconNames, manifest, PackError, savedData, serverFiles, siteFiles, sources, type Files, type Kind, type Manifest, type Source } from './pack';
import { mayRead, mayWrite } from './paths';
import { notOurs } from './providers/cloudflare-made';
import { Domains } from './domains';
import { Jobs } from './jobs';
import type { Online, Plan, Provider, Session, Who } from './providers/types';
import { pageFiles, readWorker, workerFiles, type SignInPaths } from './providers/worker-config';
import { isSignInName } from './providers/worker-door';
import { Lacks, SignIn, type SignInStore } from './sign-in';
import { openState, type State } from './state';
import { bringBack, update, type Brought, type SyncDeps } from './sync';
import { Usage } from './usage';

export interface DeployHost {
  root: string;
  configDir: string;
  providers: Provider[];
  /** Lucide's shapes for icon names. */
  icons(names: string[]): Record<string, unknown>;
  /** Saves notes that are open with changes, before notes are read or written. */
  flush(): Promise<void>;
  changed(): void;
  /** The people and the Google client of all projects. */
  signIn: SignInStore;
}

export interface Request {
  source: Source;
  provider: string;
  account: string;
  project: string;
  newProject: boolean;
  /** The provider's own fields, by id. */
  extra?: Record<string, string>;
  people: string[] | null;
  /** Whether `people` or everyone in Sign-in can open it. */
  who?: Who;
}

export interface Checked extends Plan {
  notes: string[];
  files: { path: string; size: number }[];
  /** The app's saved data goes along. */
  data: boolean;
  settings: boolean;
  /** What Sign-in has to have first. */
  lacks?: Lacks;
}

export interface Secret {
  name: string;
  description: string;
  set: boolean;
  /** The app's package.json names it. */
  named: boolean;
}

export type Status = 'online' | 'changed' | 'failed' | 'never' | 'removing';

const settingsHash = (m: Manifest) => hash(JSON.stringify([m.name, m.settings]));
const message = (e: unknown) => (e as Error)?.message ?? String(e);

export class Deploys {
  readonly state: State;
  /** What is being done now, by app id. */
  readonly busy = new Map<string, string>();
  /** The user's own addresses. */
  readonly domains: Domains;
  /** Who can sign in, for all projects. */
  readonly signIn: SignIn;
  /** What the accounts used today, and the long jobs the apps report. */
  readonly usage: Usage;
  readonly jobs: Jobs;
  private last: Promise<unknown> = Promise.resolve();

  constructor(private host: DeployHost) {
    this.state = openState(host.root, host.configDir);
    this.domains = new Domains({
      state: this.state,
      open: async (o) => {
        const p = this.provider(o.provider, o.source.kind);
        if (!p.domain) throw new Error(`${o.source.name} cannot have an address of your own.`);
        return p.domain(o);
      },
      work: (o, first, fn) => this.work(o, first, fn, true),
      busy: (o) => this.busy.has(o.id),
      changed: () => host.changed(),
    });
    this.jobs = new Jobs(host.root, host.configDir);
    this.usage = new Usage({ root: host.root, configDir: host.configDir, state: this.state, provider: (o) => this.provider(o.provider, o.source.kind), busy: () => this.busy.size > 0, changed: () => host.changed() });
    this.signIn = new SignIn({
      store: host.signIn,
      state: this.state,
      paths: (o) => this.signInPaths(o.source),
      work: (o, first, fn) => this.work(o, first, fn, true),
      session: (o, fn) => this.session(o, fn),
      door: async (o) => this.provider(o.provider, o.source.kind).door?.(o),
      busy: (o) => this.busy.has(o.id),
      idle: () => this.last,
      changed: () => host.changed(),
    });
  }

  /** What an app with its own Worker says of its sign-in. Null: its own code decides, or its files cannot be read. */
  signInPaths(source: Source): SignInPaths | null {
    if (source.kind !== 'worker') return null;
    try {
      return readWorker(this.dir(source)).signIn;
    } catch {
      return null;
    }
  }

  /** Suggested first. */
  get providers(): Provider[] {
    return this.host.providers;
  }

  /** With a kind: the provider as it is for things of that kind. */
  provider(id: string, kind?: Kind): Provider {
    const p = this.host.providers.find((x) => x.id === id);
    if (!p) throw new Error(`This version of the plugin does not know ${id}.`);
    return (kind && p.for?.(kind)) ?? p;
  }

  /** Writes the skill that tells agents what a provider holds for this project's apps. */
  saveSkill(p: Provider): void {
    if (!p.agents) return;
    const { path: rel, text } = p.agents.skill;
    const root = fs.realpathSync(this.host.root);
    const file = path.join(root, rel);
    let there = file;
    while (!fs.existsSync(there)) there = path.dirname(there);
    if (fs.realpathSync(there) !== there) throw new Error(`${rel} is reached through a link.`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text(this.state.all(), `${this.host.configDir}/deploy.json`));
  }

  sources(): Source[] {
    return sources(this.host.root);
  }

  private manifest(source: Source): Manifest {
    const now = this.sources().find((s) => s.folder === source.folder);
    if (!now) throw new PackError(`${source.folder} is not in this project any more.`);
    return manifest(this.host.root, now, this.host.configDir);
  }

  private dir(source: Source): string {
    return path.join(this.host.root, source.folder);
  }

  /** The app as it is now, which is put online the way it was. */
  private now(o: Online): Manifest {
    const kind = this.sources().find((s) => s.folder === o.source.folder)?.kind;
    if (kind && (kind === 'worker') !== (o.source.kind === 'worker')) throw new PackError(`${o.source.name} ${kind === 'worker' ? 'has a wrangler.jsonc of its own now' : 'has no wrangler.jsonc any more'}. Remove it here, then put it online again.`);
    return this.manifest(o.source);
  }

  private files(m: Manifest): Files {
    if (m.kind === 'worker') return workerFiles(readWorker(this.dir(m)));
    if (m.kind === 'server') return serverFiles(this.host.root, m);
    return m.kind === 'site' ? siteFiles(this.host.root, m) : appFiles(this.host.root, m);
  }

  /** The notes an app may read, which are the ones that go online. */
  private notesOf(a: { read: string }): string[] {
    return projectNotes(this.host.root).list((p) => mayRead(a.read, p));
  }

  /** What putting this online would do. Changes nothing, here or online. */
  async check(r: Request): Promise<Checked> {
    await this.host.flush();
    const m = this.manifest(r.source);
    const p = this.provider(r.provider, m.kind);
    this.newId(p, r);
    // Of an app with its own Worker, only the page files can be counted: Wrangler packs its code.
    const files = m.kind === 'worker' ? pageFiles(readWorker(this.dir(m))) : this.files(m);
    const isApp = m.kind === 'app';
    const plan = await p.plan({ ...r, extra: r.extra ?? {}, open: !r.people, dir: this.dir(m) });
    const paths = m.kind === 'worker' ? readWorker(this.dir(m)).signIn : null;
    const lacks = paths && (await this.signIn.given(r, paths, true).then(() => null, (e) => { if (e instanceof Lacks) return e; throw e; }));
    return {
      ...plan,
      ...(paths ? { after: [...(plan.after ?? []), 'Add the app’s address to the Google client, or no one can sign in. The Sign-in page has it to copy.'] } : {}),
      ...(lacks ? { lacks } : {}),
      notes: isApp ? this.notesOf(access(m)) : [],
      files: [...files].map(([p, b]) => ({ path: p, size: b.length })),
      data: isApp && Object.keys(savedData(this.host.root, m.id, this.host.configDir)).length > 0,
      settings: isApp && Object.keys(m.settings).length > 0,
    };
  }

  /** Whether something changed here since the last update. */
  status(o: Online): Status {
    if (o.made.removing) return 'removing';
    if (o.at === undefined) return 'never';
    if (o.error) return 'failed';
    try {
      const m = this.now(o);
      if (filesHash(this.files(m)) !== o.pages) return 'changed';
      if (m.kind === 'worker') {
        const paths = this.signInPaths(m);
        if (paths?.callback !== o.signedIn?.callback || paths?.private !== o.signedIn?.private) return 'changed';
      }
      if (m.kind !== 'app') return 'online';
      const a = access(m);
      if (settingsHash(m) !== o.settings || a.read !== o.access?.read || a.write !== o.access?.write) return 'changed';
      const notes = projectNotes(this.host.root);
      const paths = this.notesOf(a);
      const there = new Set(paths);
      const same = paths.every((p) => o.marks[p]?.local === hash(notes.read(p) ?? '')) && Object.keys(o.marks).every((p) => there.has(p));
      return same ? 'online' : 'changed';
    } catch {
      return 'changed';
    }
  }

  /** An app with its own Worker has one place online, so it is in the list once. */
  private newId(p: Provider, r: Request): string {
    const id = p.newId(r.source, this.dir(r.source));
    const same = this.state.all().find((o) => o.id === id || (r.source.kind === 'worker' && o.source.kind === 'worker' && o.source.folder === r.source.folder));
    if (same) throw new Error(`${same.source.name} is in the list already${same.source.folder === r.source.folder ? '' : `, and its Worker is called ${id} too`}. Update it there.`);
    return id;
  }

  async put(r: Request): Promise<Online> {
    const p = this.provider(r.provider, r.source.kind);
    if (r.source.kind === 'app' && !r.people?.length) throw new Error('Choose who can open it.');
    const id = this.newId(p, r);
    // Refuse what cannot go online before anything is made.
    this.files(this.manifest(r.source));
    const extra = Object.fromEntries(Object.entries(r.extra ?? {}).filter(([, v]) => v));
    const url = await p.address({ id, project: r.project, extra });
    const o: Online = { id, source: r.source, provider: p.id, account: r.account, project: r.project, ...(Object.keys(extra).length ? { extra } : {}), people: r.people, ...(r.who ? { who: r.who } : {}), url, made: {}, marks: {} };
    if (r.newProject) o.made.project = 'to make';
    await this.state.add(o);
    await this.update(o);
    return o;
  }

  /** Brings changed notes back, then puts everything online as it is in the project. Also finishes a first try that failed. `heard` gets each step. */
  update(o: Online, heard?: (text: string) => void): Promise<Brought> {
    return this.work(o, 'Starting…', async (step) => {
      if (o.made.removing) throw new Error(`${o.source.name} is being removed.`);
      const p = this.provider(o.provider, o.source.kind);
      const m = this.now(o);
      let files = this.files(m);
      // Read first, so that nothing is changed when something of it is missing.
      const paths = m.kind === 'worker' ? readWorker(this.dir(m)).signIn : null;
      const signIn = paths ? await this.signIn.given(o, paths, true) : undefined;
      if (o.who === 'list') await this.signIn.read();
      const people = this.signIn.peopleOf(o);
      if (o.made.project === 'to make') {
        step(`Making the project ${o.project}…`);
        // One that is there was made by a try that stopped. Some providers give it an id of their own.
        const there = (await p.projects(o.account)).find((x) => x.id === o.project || x.name === o.project);
        o.project = there?.id ?? (await p.newProject!.create(o.account, o.project));
        o.made.project = o.project;
        await this.state.save();
      }
      return this.session(o, (s) => this.undoing(o, s, async () => {
        let brought: Brought = { written: [], beside: [], failed: [] };
        if (m.kind === 'app') {
          const old = o.access;
          const now = access(m);
          // First by the old patterns: a note people could write until now must not be lost to the new ones.
          if (old) brought = await this.bring(o, s, step);
          if (brought.failed[0]) throw new Error(`${brought.failed[0].path} changed online and could not be brought back: ${brought.failed[0].why}`);
          await s.prepare({ name: m.name, settings: m.settings, access: now, people, data: o.at === undefined ? savedData(this.host.root, m.id, this.host.configDir) : {} }, step);
          o.access = old ?? now;
          o.people = people;
          await this.state.save();
          step('Sending notes…');
          const either = (path: string) => mayWrite(now.write, path) || (!!old && mayWrite(old.write, path));
          const more = await update(this.sync(o, s), either, () => ({ paths: this.notesOf(now), readable: (path) => mayRead(now.read, path) }));
          brought = { written: [...brought.written, ...more.written], beside: [...brought.beside, ...more.beside], failed: [] };
          o.access = now;
          await this.state.save();
        }
        if (m.kind === 'server') {
          await s.prepare({ name: m.name, settings: {}, access: { read: '', write: '' }, people, data: {} }, step);
          if (o.people) o.people = people;
        }
        if (m.kind === 'worker') {
          // Its build runs first, so what is sent is there only after.
          await s.prepare({ name: m.name, settings: {}, access: { read: '', write: '' }, people: [], data: {}, ...(signIn ? { signIn } : {}) }, step);
          files = this.files(m);
        }
        await s.publish({
          ...(m.kind === 'server' ? { exec: executables(this.host.root, m, files) } : {}),
          spa: m.kind === 'app',
          code: m.code,
          build: (page) => (page ? appPage(m, files, { ...page, app: o.id, title: m.name, entry: m.entry, icons: this.host.icons(iconNames(files)) }, { script: p.script, styles: helenite }) : files),
        }, step);
        Object.assign(o, { source: { kind: m.kind, folder: m.folder, id: m.id, name: m.name }, pages: filesHash(files), at: Date.now() }, m.kind === 'app' ? { settings: settingsHash(m) } : {});
        return brought;
      }));
    }, false, heard);
  }

  /** Brings back what changed online, and sends nothing. */
  bringBack(o: Online): Promise<Brought> {
    return this.work(o, 'Bringing notes back…', (step) => this.session(o, async (s) => {
      const brought = await this.bring(o, s, step);
      if (o.todo) await s.look?.();
      return brought;
    }), true);
  }

  /** Names who can open one app. The list of Sign-in does not count for it from then on. */
  setPeople(o: Online, people: string[]): Promise<void> {
    // Who may open a site, or a server anyone can, is not a list.
    if (o.source.kind === 'site' || (o.source.kind !== 'worker' && !o.people) || !people.length) throw new Error('Choose who can open it.');
    return this.signIn.choose(o, 'own', people);
  }

  /** The secrets an app asks for and those it has, by name. No value can be read. */
  async secrets(o: Online): Promise<Secret[]> {
    const set = await this.session(o, async (s) => (await s.secrets?.list()) ?? []);
    const all = this.provider(o.provider, o.source.kind).secretNotes?.(this.dir(o.source)) ?? [];
    // Those Deploy sets by itself are changed in Sign-in only.
    const theirs = (name: string) => !(isSignInName(name) && this.signIn.takesPart(o));
    const named = all.filter((n) => theirs(n.name));
    return [
      ...named.map((n) => ({ ...n, set: set.includes(n.name), named: true })),
      ...set.filter((name) => theirs(name) && !named.some((n) => n.name === name)).map((name) => ({ name, description: 'On the Worker, but not named in package.json.', set: true, named: false })),
    ];
  }

  /** Saves a secret, or clears it when there is no value. It counts at once. */
  setSecret(o: Online, name: string, value: string | null): Promise<void> {
    if (value === '') return Promise.reject(new Error('Type the value.'));
    if (isSignInName(name) && this.signIn.takesPart(o)) return Promise.reject(new Error(`${name} is set in Sign-in.`));
    return this.work(o, 'Changing a secret…', () =>
      this.session(o, async (s) => {
        if (!s.secrets) throw new Error(`${o.source.name} has no secrets.`);
        await (value === null ? s.secrets.clear(name) : s.secrets.set(name, value));
      }), true);
  }

  /** Shuts people out, brings their changes back, then deletes. When bringing back fails, nothing is deleted. */
  remove(o: Online): Promise<Brought & { data?: string }> {
    // Nothing of it was put online, so there is nothing to sign in for or to delete.
    if (notOurs(o)) return this.work(o, 'Removing…', async () => (await this.drop(o), { written: [], beside: [], failed: [] }), true);
    return this.work(o, 'Bringing notes back…', async (step) => {
      const done = await this.session(o, async (s) => {
        let brought: Brought & { data?: string } = { written: [], beside: [], failed: [] };
        if (o.source.kind === 'app' && o.access && !o.made.removing) {
          await s.setPeople({ people: [], access: o.access });
          try {
            brought = await this.bring(o, s, step);
            if (brought.failed[0]) throw new Error(`${brought.failed[0].path} could not be brought back: ${brought.failed[0].why}`);
            brought.data = this.keepData(o, await s.data());
          } catch (e) {
            const back = await s.setPeople({ people: o.people ?? [], access: o.access }).then(() => '', () => ' Until you press Who can open it and save, no one can open it.');
            throw new Error(`${message(e)} Nothing was deleted.${back}`);
          }
        }
        o.made.removing = 'yes';
        await this.state.save();
        try {
          await s.remove(step);
        } catch (e) {
          o.error = message(e);
          await this.state.save();
          throw e;
        }
        return brought;
      });
      await this.drop(o);
      return done;
    }, true);
  }

  /** Off the list, with the jobs it reported, unless the same app is online somewhere else too. */
  private async drop(o: Online): Promise<void> {
    await this.state.drop(o.id);
    if (!this.state.all().some((x) => x.source.id === o.source.id)) this.jobs.drop(o.source.id);
  }

  /** Saved data that differs from the app's own here is kept as a file next to it. */
  private keepData(o: Online, data: Record<string, unknown>): string | undefined {
    const here = savedData(this.host.root, o.source.id, this.host.configDir);
    if (Object.entries(data).every(([k, v]) => JSON.stringify(here[k]) === JSON.stringify(v))) return undefined;
    const rel = path.posix.join(this.host.configDir, 'apps', o.source.id, `online-data-${o.id}.json`);
    fs.mkdirSync(path.dirname(path.join(this.host.root, rel)), { recursive: true });
    fs.writeFileSync(path.join(this.host.root, rel), `${JSON.stringify(data, null, 2)}\n`);
    return rel;
  }

  private async bring(o: Online, s: Session, step: (t: string) => void): Promise<Brought> {
    if (o.source.kind !== 'app' || !o.access) return { written: [], beside: [], failed: [] };
    step('Bringing notes back…');
    const { write } = o.access;
    return bringBack(this.sync(o, s), (p) => mayWrite(write, p));
  }

  private sync(o: Online, s: Session): SyncDeps {
    const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return { local: projectNotes(this.host.root), online: s.notes, marks: o.marks, save: () => this.state.save(), today };
  }

  /** When a step fails, the provider takes away what this run made. After a first try, nothing is online then. */
  private async undoing<T>(o: Online, s: Session, fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (!s.undo) throw e;
      try {
        await s.undo();
      } catch (left) {
        throw new Error(`${message(e)} What was made could not all be deleted: ${message(left)} Remove deletes the rest.`);
      }
      if (o.at === undefined) {
        delete o.access;
        o.marks = {};
        await this.state.save();
      }
      throw e;
    }
  }

  private async session<T>(o: Online, fn: (s: Session) => Promise<T>): Promise<T> {
    const s = await this.provider(o.provider, o.source.kind).open(o, () => this.state.save(), this.dir(o.source));
    try {
      return await fn(s);
    } finally {
      s.close();
    }
  }

  /** One thing at a time. `quiet` leaves the row's own state alone when it fails: what is online did not change. */
  private work<T>(o: Online, first: string, fn: (step: (text: string) => void) => Promise<T>, quiet = false, heard?: (text: string) => void): Promise<T> {
    if (this.busy.has(o.id)) return Promise.reject(new Error(`${o.source.name} is being worked on. Wait until that is done.`));
    const step = (text: string) => (this.busy.set(o.id, text), this.host.changed(), heard?.(text));
    step(first);
    const run = this.last.then(async () => {
      try {
        await this.host.flush();
        const out = await fn(step);
        if (!quiet && this.state.get(o.id)) {
          delete o.error;
          await this.state.save();
        }
        return out;
      } catch (e) {
        if (!quiet && this.state.get(o.id)) {
          o.error = message(e);
          await this.state.save().catch(() => {});
        }
        throw e;
      } finally {
        this.busy.delete(o.id);
        this.host.changed();
      }
    });
    this.last = run.catch(() => {});
    return run;
  }
}
