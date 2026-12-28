// The order of work, the same for every provider: check, put online, update, change who can open it, remove.
import fs from 'node:fs';
import path from 'node:path';
import helenite from 'page:helenite.css';
import { hash, projectNotes } from './local';
import { access, appFiles, appPage, executables, filesHash, iconNames, manifest, PackError, savedData, serverFiles, siteFiles, sources, type Files, type Manifest, type Source } from './pack';
import { mayRead, mayWrite } from './paths';
import type { Online, Plan, Provider, Session } from './providers/types';
import { openState, type State } from './state';
import { bringBack, update, type Brought, type SyncDeps } from './sync';

export interface DeployHost {
  root: string;
  configDir: string;
  providers: Provider[];
  /** Lucide's shapes for icon names. */
  icons(names: string[]): Record<string, unknown>;
  /** Saves notes that are open with changes, before notes are read or written. */
  flush(): Promise<void>;
  changed(): void;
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
}

export interface Checked extends Plan {
  notes: string[];
  files: { path: string; size: number }[];
  /** The app's saved data goes along. */
  data: boolean;
  settings: boolean;
}

export type Status = 'online' | 'changed' | 'failed' | 'never' | 'removing';

const settingsHash = (m: Manifest) => hash(JSON.stringify([m.name, m.settings]));
const message = (e: unknown) => (e as Error)?.message ?? String(e);

export class Deploys {
  readonly state: State;
  /** What is being done now, by app id. */
  readonly busy = new Map<string, string>();
  private last: Promise<unknown> = Promise.resolve();

  constructor(private host: DeployHost) {
    this.state = openState(host.root, host.configDir);
  }

  /** Suggested first. */
  get providers(): Provider[] {
    return this.host.providers;
  }

  provider(id: string): Provider {
    const p = this.host.providers.find((x) => x.id === id);
    if (!p) throw new Error(`This version of the plugin does not know ${id}.`);
    return p;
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

  private files(m: Manifest): Files {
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
    const files = this.files(m);
    const isApp = m.kind === 'app';
    const plan = await this.provider(r.provider).plan({ ...r, extra: r.extra ?? {}, open: !r.people });
    return {
      ...plan,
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
      const m = this.manifest(o.source);
      if (filesHash(this.files(m)) !== o.pages) return 'changed';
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

  async put(r: Request): Promise<Online> {
    const p = this.provider(r.provider);
    if (r.source.kind === 'app' && !r.people?.length) throw new Error('Choose who can open it.');
    const id = p.newId(r.source);
    // Refuse what cannot go online before anything is made.
    this.files(this.manifest(r.source));
    const extra = Object.fromEntries(Object.entries(r.extra ?? {}).filter(([, v]) => v));
    const url = await p.address({ id, project: r.project, extra });
    const o: Online = { id, source: r.source, provider: p.id, account: r.account, project: r.project, ...(Object.keys(extra).length ? { extra } : {}), people: r.people, url, made: {}, marks: {} };
    if (r.newProject) o.made.project = 'to make';
    await this.state.add(o);
    await this.update(o);
    return o;
  }

  /** Brings changed notes back, then puts everything online as it is in the project. Also finishes a first try that failed. */
  update(o: Online): Promise<Brought> {
    return this.work(o, 'Starting…', async (step) => {
      if (o.made.removing) throw new Error(`${o.source.name} is being removed.`);
      const p = this.provider(o.provider);
      const m = this.manifest(o.source);
      const files = this.files(m);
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
          await s.prepare({ name: m.name, settings: m.settings, access: now, people: o.people ?? [], data: o.at === undefined ? savedData(this.host.root, m.id, this.host.configDir) : {} }, step);
          o.access = old ?? now;
          await this.state.save();
          step('Sending notes…');
          const either = (path: string) => mayWrite(now.write, path) || (!!old && mayWrite(old.write, path));
          const more = await update(this.sync(o, s), either, () => ({ paths: this.notesOf(now), readable: (path) => mayRead(now.read, path) }));
          brought = { written: [...brought.written, ...more.written], beside: [...brought.beside, ...more.beside], failed: [] };
          o.access = now;
          await this.state.save();
        }
        if (m.kind === 'server') await s.prepare({ name: m.name, settings: {}, access: { read: '', write: '' }, people: o.people ?? [], data: {} }, step);
        await s.publish({
          ...(m.kind === 'server' ? { exec: executables(this.host.root, m, files) } : {}),
          spa: m.kind === 'app',
          code: m.code,
          build: (page) => (page ? appPage(m, files, { ...page, app: o.id, title: m.name, entry: m.entry, icons: this.host.icons(iconNames(files)) }, { script: p.script, styles: helenite }) : files),
        }, step);
        Object.assign(o, { source: { kind: m.kind, folder: m.folder, id: m.id, name: m.name }, pages: filesHash(files), at: Date.now() }, m.kind === 'app' ? { settings: settingsHash(m) } : {});
        return brought;
      }));
    });
  }

  /** Brings back what changed online, and sends nothing. */
  bringBack(o: Online): Promise<Brought> {
    return this.work(o, 'Bringing notes back…', (step) => this.session(o, async (s) => {
      const brought = await this.bring(o, s, step);
      if (o.todo) await s.look?.();
      return brought;
    }), true);
  }

  setPeople(o: Online, people: string[]): Promise<void> {
    // Who may open a site, or a server anyone can, is not a list.
    if (o.source.kind === 'site' || !o.people || !people.length) throw new Error('Choose who can open it.');
    return this.work(o, 'Changing who can open it…', () =>
      this.session(o, async (s) => {
        // Before it was ever set up, there is nothing online to change yet.
        if (o.access || o.source.kind === 'server') await s.setPeople({ people, access: o.access ?? { read: '', write: '' } });
        o.people = people;
      }), true);
  }

  /** Shuts people out, brings their changes back, then deletes. When bringing back fails, nothing is deleted. */
  remove(o: Online): Promise<Brought & { data?: string }> {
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
      await this.state.drop(o.id);
      return done;
    }, true);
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
    const s = await this.provider(o.provider).open(o, () => this.state.save());
    try {
      return await fn(s);
    } finally {
      s.close();
    }
  }

  /** One thing at a time. `quiet` leaves the row's own state alone when it fails: what is online did not change. */
  private work<T>(o: Online, first: string, fn: (step: (text: string) => void) => Promise<T>, quiet = false): Promise<T> {
    if (this.busy.has(o.id)) return Promise.reject(new Error(`${o.source.name} is being worked on. Wait until that is done.`));
    const step = (text: string) => (this.busy.set(o.id, text), this.host.changed());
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
