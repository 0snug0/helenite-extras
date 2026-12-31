// An app's own wrangler.jsonc: read, checked against the settings this plugin knows, and written again for one run of
// Wrangler. Anything else is refused by name, as some settings (`routes`) take over what is in use without asking.
import fs from 'node:fs';
import path from 'node:path';
import { hasWorker, PackError, SECRET, walk, WORKER_CONFIG, type Files } from '../pack';

export interface WorkerConfig {
  /** The app's folder, with links resolved. */
  dir: string;
  name: string;
  /** Paths in the app's folder. */
  main: string;
  pages: string | null;
  build: { command: string; cwd: string } | null;
  databases: { name: string; id: string | null; migrations: string | null }[];
  buckets: string[];
  /** Every name the Worker's code gets something by, secrets apart. */
  bindings: string[];
  raw: Record<string, any>;
  /** It takes the people and the Google client from Deploy (`helenite.signIn` in its package.json). */
  signIn: SignInPaths | null;
}

/** Paths on the app's own address: where Google sends people back to, and one that refuses whoever is not signed in. */
export interface SignInPaths {
  callback: string;
  private: string;
}

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);

/** JSON with comments and commas at the end, as Wrangler reads it. */
export function parseJsonc(text: string): unknown {
  const token = /"(?:[^"\\]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
  const plain = text.replace(/^\uFEFF/, '').replace(token, (t) => (t[0] === '"' ? t : ' '));
  return JSON.parse(plain.replace(/"(?:[^"\\]|\\.)*"|,(?=\s*[}\]])/g, (t) => (t === ',' ? '' : t)));
}

const bad = (text: string) => new PackError(`${WORKER_CONFIG}: ${text}`);

type Rule = 'text' | 'yes or no' | 'number' | 'list of texts' | 'texts or yes or no' | 'anything' | { [key: string]: Rule } | [{ [key: string]: Rule }];
const LOGS: Rule = { enabled: 'yes or no', head_sampling_rate: 'number', invocation_logs: 'yes or no', persist: 'yes or no', destinations: 'list of texts' };
const RULES: { [key: string]: Rule } = {
  $schema: 'text',
  name: 'text',
  main: 'text',
  compatibility_date: 'text',
  compatibility_flags: 'list of texts',
  workers_dev: 'yes or no',
  preview_urls: 'yes or no',
  d1_databases: [{ binding: 'text', database_name: 'text', database_id: 'text', migrations_dir: 'text', migrations_table: 'text' }],
  r2_buckets: [{ binding: 'text', bucket_name: 'text' }],
  assets: { directory: 'text', binding: 'text', run_worker_first: 'texts or yes or no', html_handling: 'text', not_found_handling: 'text' },
  build: { command: 'text', cwd: 'text' },
  vars: 'anything',
  observability: { enabled: 'yes or no', head_sampling_rate: 'number', logs: LOGS, traces: { enabled: 'yes or no', head_sampling_rate: 'number', persist: 'yes or no', destinations: 'list of texts' } },
};

function checkKeys(value: unknown, rule: Rule, at: string): void {
  const texts = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === 'string');
  if (rule === 'anything') {
    if (!isObj(value)) throw bad(`${at} has to be a list of names and values.`);
  } else if (Array.isArray(rule)) {
    if (!Array.isArray(value)) throw bad(`${at} has to be a list.`);
    value.forEach((v, i) => checkKeys(v, rule[0], `${at}[${i}]`));
  } else if (typeof rule === 'object') {
    if (!isObj(value)) throw bad(`${at || 'the file'} has to be a list of names and values.`);
    for (const [key, v] of Object.entries(value)) {
      const full = at ? `${at}.${key}` : key;
      if (full === 'routes' || full === 'route') throw bad('Deploy does not use routes, as they can take over an address in use. Put the app online, then choose Add your own domain in its menu.');
      if (!Object.hasOwn(rule, key)) throw bad(`Deploy does not know the setting ${full}, so it does not put this online.`);
      checkKeys(v, rule[key]!, full);
    }
  } else {
    const ok = { text: typeof value === 'string' && value !== '', 'yes or no': typeof value === 'boolean', number: typeof value === 'number', 'list of texts': texts(value), 'texts or yes or no': typeof value === 'boolean' || texts(value) }[rule];
    if (!ok) throw bad(`${at} has to be ${{ text: 'a text', 'yes or no': 'true or false', number: 'a number', 'list of texts': 'a list of texts', 'texts or yes or no': 'true, false or a list of texts' }[rule]}.`);
  }
}

/** The path as it is in the app's folder. Refused when it leads out of it, also through a link. */
function inside(dir: string, given: string, what: string): string {
  const abs = path.resolve(dir, given);
  const isIn = (p: string) => p === dir || p.startsWith(dir + path.sep);
  let there = abs;
  while (isIn(there) && !fs.existsSync(there)) {
    // A link that leads nowhere yet could lead out once the build ran.
    if (fs.lstatSync(there, { throwIfNoEntry: false })) throw bad(`${what} (${given}) is a link that leads nowhere.`);
    there = path.dirname(there);
  }
  if (path.isAbsolute(given) || !isIn(abs) || !isIn(fs.realpathSync(there))) throw bad(`${what} (${given}) leads out of the app’s folder.`);
  return path.relative(dir, abs) || '.';
}

const NAMES = {
  Worker: /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/,
  database: /^[A-Za-z0-9][\w-]{0,63}$/,
  bucket: /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/,
};
function named(value: unknown, kind: keyof typeof NAMES, at: string): string {
  if (typeof value !== 'string') throw bad(`${at} is missing: Deploy finds the ${kind} by its name.`);
  if (!NAMES[kind].test(value)) throw bad(`"${value}" (${at}) is not a name a ${kind} can have.`);
  return value;
}

/** Null when the app does not say that it takes part. */
function signInPaths(dir: string): SignInPaths | null {
  const file = path.join(dir, 'package.json');
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  let said: unknown;
  try {
    said = JSON.parse(text)?.helenite?.signIn;
  } catch (e) {
    // Taking it for an app that does not take part would leave its people as they are.
    if (text.includes('"signIn"')) throw new PackError(`package.json cannot be read. ${(e as Error).message}`);
  }
  if (said === undefined || said === null) return null;
  const here = 'https://app.invalid';
  const read = (key: keyof SignInPaths): string => {
    const p = isObj(said) ? said[key] : undefined;
    const ok = typeof p === 'string' && /^\/[^\s\\#]*$/.test(p) && URL.canParse(p, here) && new URL(p, here).origin === here && !(key === 'callback' && p.includes('?'));
    if (!ok) throw new PackError(`package.json: helenite.signIn.${key} has to be a path of the app that starts with /.`);
    return p;
  };
  return { callback: read('callback'), private: read('private') };
}

/** Reads and checks the settings. Nothing is run, and nothing outside the folder is read. */
export function readWorker(folder: string): WorkerConfig {
  if (!hasWorker(folder)) throw new PackError(`There is no ${WORKER_CONFIG} in the app’s folder.`);
  const dir = fs.realpathSync(folder);
  let raw: unknown;
  try {
    raw = parseJsonc(fs.readFileSync(path.join(dir, WORKER_CONFIG), 'utf8'));
  } catch (e) {
    throw bad(`it cannot be read. ${(e as Error).message}`);
  }
  checkKeys(raw, RULES, '');
  const c = raw as Record<string, any>;
  const name = named(c.name, 'Worker', 'name');
  for (const key of ['main', 'compatibility_date']) if (!c[key]) throw bad(`${key} is missing.`);
  if (c.workers_dev === false) throw bad('workers_dev is false, so the Worker would have no address.');
  if (c.assets && !c.assets.directory) throw bad('assets.directory is missing.');
  if (c.build && !c.build.command) throw bad('build.command is missing.');
  const main = inside(dir, c.main, 'main');
  const pages = c.assets ? inside(dir, c.assets.directory, 'assets.directory') : null;
  if (pages === '.') throw bad('assets.directory is the whole app, and all of it would be public.');
  const databases = ((c.d1_databases ?? []) as Record<string, string>[]).map((d, i) => ({
    name: named(d.database_name, 'database', `d1_databases[${i}].database_name`),
    id: d.database_id ?? null,
    migrations: d.migrations_dir ? inside(dir, d.migrations_dir, `d1_databases[${i}].migrations_dir`) : null,
  }));
  const buckets = ((c.r2_buckets ?? []) as Record<string, string>[]).map((b, i) => named(b.bucket_name, 'bucket', `r2_buckets[${i}].bucket_name`));
  return {
    dir,
    name,
    main,
    pages,
    build: c.build ? { command: c.build.command, cwd: inside(dir, c.build.cwd ?? '.', 'build.cwd') } : null,
    databases,
    buckets: [...new Set(buckets)],
    bindings: [...[...(c.d1_databases ?? []), ...(c.r2_buckets ?? []), c.assets].map((b) => b?.binding).filter(Boolean), ...Object.keys(c.vars ?? {})],
    raw: c,
    signIn: signInPaths(dir),
  };
}

/** The settings Wrangler gets: full paths, the account and the databases' ids, and no build, which has run by then. */
export function realSettings(w: WorkerConfig, account: string, ids: Map<string, string>): Record<string, unknown> {
  const { $schema: _s, build: _b, ...rest } = w.raw;
  const at = (p: string) => path.join(w.dir, p);
  return {
    ...rest,
    account_id: account,
    send_metrics: false,
    workers_dev: true,
    preview_urls: rest.preview_urls ?? false,
    main: at(w.main),
    ...(w.pages ? { assets: { ...rest.assets, directory: at(w.pages) } } : {}),
    ...(w.databases.length ? { d1_databases: w.databases.map((d, i) => ({ ...rest.d1_databases[i], database_id: ids.get(d.name), ...(d.migrations ? { migrations_dir: at(d.migrations) } : {}) })) } : {}),
  };
}

/** The page files as they are now. Wrangler sends dot files and what links lead to as well, so those are looked at too. */
export function pageFiles(w: WorkerConfig): Files {
  const files: Files = new Map();
  if (!w.pages) return files;
  const root = path.join(w.dir, w.pages);
  if (!fs.existsSync(root)) return files;
  const read = (rel: string) => {
    for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isSymbolicLink()) throw new PackError(`${w.pages}/${r} is a link. Page files have to be in the folder itself.`);
      if (SECRET.test(r) || /^\.(env|dev\.vars)/.test(e.name)) throw new PackError(`${w.pages}/${r} looks like a secret, and page files can be public. Move it out of ${w.pages}.`);
      if (e.isDirectory()) read(r);
      else if (e.isFile()) files.set(r, fs.readFileSync(path.join(root, r)));
    }
  };
  read('');
  return files;
}

/** All that decides what is online: the settings, the Worker's folder, the page files and the database changes. */
export function workerFiles(w: WorkerConfig): Files {
  const files: Files = new Map([[WORKER_CONFIG, fs.readFileSync(path.join(w.dir, WORKER_CONFIG))]]);
  for (const [p, bytes] of pageFiles(w)) files.set(`${w.pages}/${p}`, bytes);
  for (const from of [path.dirname(w.main), ...w.databases.flatMap((d) => d.migrations ?? [])]) {
    const root = path.join(w.dir, from);
    if (fs.existsSync(root)) for (const p of walk(root)) files.set(path.posix.join(from, p), fs.readFileSync(path.join(root, p)));
  }
  return files;
}

/** What `cloudflare.bindings` in the app's package.json says of its secrets: Cloudflare's own place for it. */
export function secretNotes(w: WorkerConfig): { name: string; description: string }[] {
  let said: unknown;
  try {
    said = JSON.parse(fs.readFileSync(path.join(w.dir, 'package.json'), 'utf8'))?.cloudflare?.bindings;
  } catch {}
  if (!isObj(said)) return [];
  return Object.entries(said)
    .filter(([name]) => isSecretName(name) && !w.bindings.includes(name))
    .map(([name, v]) => ({ name, description: typeof v?.description === 'string' ? v.description : '' }));
}

export const isSecretName = (name: string): boolean => /^[A-Za-z_]\w{0,254}$/.test(name);
