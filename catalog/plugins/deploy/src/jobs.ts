// The long jobs apps report, one file each: <config>/deploy/<app id>/<job id>.json. A script outside Helenite writes them
// too, so what is in a file is checked, cut and only ever shown as text.
import fs from 'node:fs';
import path from 'node:path';

export const STATES = ['running', 'paused', 'failed', 'done'] as const;
export type JobState = (typeof STATES)[number];

export interface Job {
  id: string;
  name: string;
  done?: number;
  total?: number;
  unit?: string;
  state: JobState;
  /** When a paused job goes on. */
  until?: number;
  /** When it was last heard of. */
  at: number;
  text?: string;
}
/** A file that is there and cannot be read. */
export interface BadJob {
  id: string;
  bad: true;
}

const FOLDER = 'deploy';
const MOST = 20;
const LONGEST = 200;
const LARGEST = 64 * 1024;
const DAY = 86_400_000;
const NAME = /^[A-Za-z0-9][\w.-]{0,63}$/;

const cut = (v: unknown, most = LONGEST): string => {
  const text = typeof v === 'string' ? Array.from(v.replace(/\s+/g, ' ').trim()) : [];
  return text.length > most ? `${text.slice(0, most - 1).join('')}…` : text.join('');
};
const amount = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined);
const time = (v: unknown): number | undefined => {
  const at = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isNaN(at) ? undefined : at;
};

/** Null when it is no job. `heard`: when the file was written, for one that does not say. */
export function parseJob(id: string, raw: any, heard: number): Job | null {
  const name = cut(raw?.name);
  if (raw?.version !== 1 || !name || !STATES.includes(raw.state)) return null;
  const [done, total, until] = [amount(raw.done), amount(raw.total), time(raw.until)];
  const [unit, text] = [cut(raw.unit, 40), cut(raw.text)];
  return {
    id, name, state: raw.state, at: time(raw.at) ?? heard,
    ...(done !== undefined ? { done } : {}), ...(total ? { total } : {}), ...(unit ? { unit } : {}),
    ...(until !== undefined && raw.state === 'paused' ? { until } : {}), ...(text ? { text } : {}),
  };
}

export class Jobs {
  readonly folder: string;

  constructor(root: string, private configDir: string, private now: () => number = Date.now) {
    this.folder = path.join(root, configDir, FOLDER);
  }

  /** The app's own folder. Null when its id is no plain name, or the folder is a link to somewhere else. */
  private dir(app: string): string | null {
    if (!NAME.test(app)) return null;
    const dir = path.join(this.folder, app);
    for (const p of [this.folder, dir]) if (fs.lstatSync(p, { throwIfNoEntry: false })?.isSymbolicLink()) return null;
    return dir;
  }

  /** The app's jobs by their id. A finished one stays for a day; of more than 20, those heard of last. */
  of(app: string): (Job | BadJob)[] {
    const dir = this.dir(app);
    let names: string[] = [];
    try {
      if (dir) names = fs.readdirSync(dir);
    } catch {}
    const all: { job: Job | BadJob; at: number }[] = [];
    for (const file of names) {
      const id = file.slice(0, -'.json'.length);
      if (!file.endsWith('.json') || !NAME.test(id)) continue;
      const stat = fs.lstatSync(path.join(dir!, file), { throwIfNoEntry: false });
      if (!stat?.isFile()) continue;
      let job: Job | null = null;
      try {
        if (stat.size <= LARGEST) job = parseJob(id, JSON.parse(fs.readFileSync(path.join(dir!, file), 'utf8')), stat.mtimeMs);
      } catch {}
      if (job?.state === 'done' && this.now() - job.at > DAY) continue;
      all.push({ job: job ?? { id, bad: true }, at: job?.at ?? stat.mtimeMs });
    }
    return all.sort((a, b) => b.at - a.at).slice(0, MOST).map((x) => x.job).sort((a, b) => (a.id < b.id ? -1 : 1));
  }

  /** Where a job's file is, as the user sees it. */
  file(app: string, id: string): string {
    return `${this.configDir}/${FOLDER}/${app}/${id}.json`;
  }

  /** Writes a job of this app. Throws with what is wrong with it. */
  write(app: string, raw: any): void {
    const id = raw?.id;
    if (typeof id !== 'string' || !NAME.test(id)) throw new Error('A job needs an id of letters, digits, dots, dashes and underscores.');
    const job = parseJob(id, { ...raw, version: 1, at: undefined }, this.now());
    if (!job) throw new Error(`A job needs a name and a state: ${STATES.join(', ')}.`);
    const dir = this.dir(app);
    if (!dir) throw new Error(`Jobs of ${app} cannot be kept.`);
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${id}.json`);
    if (!fs.existsSync(file) && fs.readdirSync(dir).filter((n) => n.endsWith('.json')).length >= MOST) this.clear(dir);
    const { id: _, at, until, ...rest } = job;
    const iso = (ms: number) => new Date(ms).toISOString();
    const kept = { version: 1, ...rest, ...(until === undefined ? {} : { until: iso(until) }), at: iso(at) };
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify(kept, null, 2)}\n`);
    fs.renameSync(tmp, file);
  }

  /** Makes room for one more: those not heard of for longest go. */
  private clear(dir: string): void {
    const files = fs.readdirSync(dir).filter((n) => n.endsWith('.json')).map((n) => ({ file: path.join(dir, n), at: fs.statSync(path.join(dir, n)).mtimeMs })).sort((a, b) => b.at - a.at);
    for (const { file } of files.slice(MOST - 1)) fs.rmSync(file, { force: true });
  }

  /** When an app is taken offline. */
  drop(app: string): void {
    const dir = this.dir(app);
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }

  /** Calls `changed` when a file here is written, also by a script. The folder need not be there yet. */
  watch(changed: () => void): () => void {
    let inner: fs.FSWatcher | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const say = () => (clearTimeout(timer), (timer = setTimeout(changed, 200)));
    const attach = () => {
      const there = fs.lstatSync(this.folder, { throwIfNoEntry: false })?.isDirectory();
      if (!there) return void (inner?.close(), (inner = null));
      if (inner) return;
      try {
        // Usage's own file is not news.
        inner = fs.watch(this.folder, { recursive: true }, (_, name) => (String(name).startsWith('usage.json') ? undefined : say()));
        inner.on('error', () => (inner?.close(), (inner = null)));
      } catch {}
    };
    let outer: fs.FSWatcher | null = null;
    try {
      outer = fs.watch(path.dirname(this.folder), (_, name) => {
        if (name !== FOLDER) return;
        attach();
        say();
      });
      outer.on('error', () => outer?.close());
    } catch {}
    attach();
    return () => (clearTimeout(timer), outer?.close(), inner?.close());
  }
}
