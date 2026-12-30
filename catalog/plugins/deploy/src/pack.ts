// What goes online for one app or site: the page files, which anyone with the address can download, and apart from them
// the notes and settings, which only the data provider gets. The rules are those of Helenite's own hosting
// (packages/publish/src/hosted/bundle.ts in the Helenite repository).
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { splitFrontmatter } from './frontmatter';
import { hash } from './local';
import { patternSource } from './paths';
import type { PageConfig } from './web/db';

/** This app or site cannot go online as it is; the message says why. */
export class PackError extends Error {}

/** `server`: a folder with its own server, told by its Dockerfile. `worker`: an app with its own Cloudflare Worker, told by its wrangler.jsonc. */
export type Kind = 'app' | 'site' | 'server' | 'worker';

export const WORKER_CONFIG = 'wrangler.jsonc';

/** An app of the project, by its folder. */
export interface Source {
  kind: Kind;
  /** Vault-relative folder, `Apps/Chores`. */
  folder: string;
  id: string;
  name: string;
}

export interface Manifest extends Source {
  entry: string;
  style: string | null;
  read: string[];
  write: string[];
  settings: Record<string, unknown>;
  /** It runs code it builds while it runs (`code: true` in app.md). */
  code: boolean;
}

const APPS = 'Apps';
const CODE = /\.(js|mjs|css|json)$/i;
const ASSET = /\.(svg|png|jpe?g|webp|gif|avif|ico|woff2?|ttf|otf|wasm|mp3|wav|ogg|mp4|webm)$/i;
const NOT_SERVED_DIRS = ['node_modules', 'src', 'build', 'tests', 'test', 'jobs'];
const NOT_SERVED = /^(package(-lock)?\.json|tsconfig.*\.json|helenite\.json)$|\.(config|test)\.[cm]?js$/i;
export const SECRET = /(^|\/)[^/]*(\.creds[^/]*|\.pem|\.key|\.p12|\.pfx)$|(^|\/)(credentials|secrets?|service-?account[^/]*)\.json$/i;
/** Names the page itself uses. */
const WRITTEN = ['index.html', 'web.js', 'helenite.css'];
/** Firebase answers everything under `__` itself; on Cloudflare the Worker answers `/__deploy/`. */
const RESERVED = /^__/;

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const has = (...p: string[]) => fs.existsSync(path.join(...p));

function front(dir: string): Record<string, any> {
  let fm: unknown;
  try {
    fm = parse(splitFrontmatter(fs.readFileSync(path.join(dir, 'app.md'), 'utf8')).yaml ?? '');
  } catch (e) {
    throw new PackError(`app.md cannot be read: ${(e as Error).message}`);
  }
  if (!isObj(fm) || fm['helenite-app'] !== 1 || typeof fm.id !== 'string') throw new PackError('app.md is not an app’s.');
  return fm;
}

/** A project made with create-helenite's site or docs template, once `build:web` has written its pages. */
const isSite = (dir: string) => (has(dir, 'content/site.json') || has(dir, 'content/docs.json')) && has(dir, 'web/index.html');

/** A folder told by a file of its own. Its name is its app.md's when it has one that reads, else the folder's. */
function folderSource(kind: Kind, dir: string, n: string): Source {
  let fm: Record<string, any> = {};
  try {
    fm = front(dir);
  } catch {}
  return { kind, folder: `${APPS}/${n}`, id: String(fm.id ?? n), name: String(fm.name ?? n) };
}

const hasFile = (dir: string, name: string) => {
  try {
    return fs.lstatSync(path.join(dir, name)).isFile();
  } catch {
    return false;
  }
};
export const hasWorker = (dir: string): boolean => hasFile(dir, WORKER_CONFIG);

/** The project's apps, sites, servers and Workers, by name. One whose app.md cannot be read is left out: Helenite shows that itself. */
export function sources(root: string): Source[] {
  const out: Source[] = [];
  let names: string[] = [];
  try {
    names = fs.readdirSync(path.join(root, APPS));
  } catch {}
  for (const n of names) {
    const dir = path.join(root, APPS, n);
    if (n.startsWith('.')) continue;
    const own = hasWorker(dir) ? 'worker' : hasFile(dir, 'Dockerfile') ? 'server' : null;
    if (own) {
      out.push(folderSource(own, dir, n));
      continue;
    }
    if (!has(dir, 'app.md')) continue;
    try {
      const fm = front(dir);
      out.push({ kind: isSite(dir) ? 'site' : 'app', folder: `${APPS}/${n}`, id: fm.id, name: String(fm.name ?? fm.id) });
    } catch {}
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const filled = (v: unknown) => (Array.isArray(v) ? v.length > 0 : isObj(v) ? Object.keys(v).length > 0 : !!v);

/** What an app may ask for that only the desktop can give. */
const DESKTOP_ONLY: [string, string][] = [
  ['backend', 'has a backend'], ['net', 'fetches from the network'], ['secrets', 'uses secrets'], ['jobs', 'runs jobs'],
  ['agentJobs', 'runs jobs with an agent'], ['agent', 'calls an agent'], ['connectors', 'uses connectors'], ['data', 'reads connected data'],
  ['browser', 'runs browser actions'], ['uses', 'uses other apps'], ['provides', 'serves other apps'], ['inbox', 'adds to your inbox'],
];

export function manifest(root: string, source: Source, configDir: string): Manifest {
  const dir = path.join(root, source.folder);
  const site = { ...source, entry: '', style: null, read: [], write: [], settings: {}, code: false };
  if (source.kind === 'server' || source.kind === 'worker') return site;
  const fm = front(dir);
  if (fm.backend !== undefined && fm.backend !== null) throw new PackError(`${source.name} has a backend, which cannot run online.`);
  if (source.kind === 'site') return site;
  const why = DESKTOP_ONLY.filter(([key]) => filled(fm[key])).map(([, text]) => text);
  if (why.length) throw new PackError(`${source.name} ${why.join(' and ')}, which does not work online.`);
  const views = Array.isArray(fm.views) ? fm.views.filter(isObj) : [];
  const view = views.find((v) => strings(v.placement ?? ['tab']).includes('tab')) ?? views[0];
  if (!view) throw new PackError(`${source.name} has no view to show.`);
  let saved: Record<string, unknown> = {};
  try {
    saved = JSON.parse(fs.readFileSync(path.join(root, configDir, 'apps', fm.id, 'settings.json'), 'utf8')) ?? {};
  } catch {}
  return {
    ...source,
    entry: path.posix.normalize(String(view.entry ?? 'view.js')),
    style: view.style ? path.posix.normalize(String(view.style)) : null,
    read: strings(fm.vault?.read),
    write: strings(fm.vault?.write),
    settings: Object.fromEntries(Object.entries(isObj(fm.settings) ? fm.settings : {}).map(([k, s]) => [k, saved[k] ?? s?.default])),
    code: fm.code === true,
  };
}

/** The app's saved data on this computer, which its online copy starts from. */
export function savedData(root: string, id: string, configDir: string): Record<string, unknown> {
  try {
    const all = JSON.parse(fs.readFileSync(path.join(root, configDir, 'apps', id, 'store.json'), 'utf8'));
    return isObj(all) ? all : {};
  } catch {
    return {};
  }
}

/** Every file under `dir`: no links, dot names or `node_modules`, nor the top folders in `skip`. */
export function walk(dir: string, skip: readonly string[] = [], rel = ''): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) {
      if (e.name !== 'node_modules' && !(rel === '' && skip.includes(e.name))) out.push(...walk(dir, skip, r));
    } else if (e.isFile()) out.push(r);
  }
  return out;
}

export type Files = Map<string, Buffer>;

function checked(files: Files, folder: string, served = true): Files {
  for (const p of files.keys()) {
    if (SECRET.test(p)) throw new PackError(`${p} looks like a secret. Move it out of ${folder}.`);
    if (served && RESERVED.test(p)) throw new PackError(`${p} has a name that cannot be served. Rename it.`);
  }
  return new Map([...files].sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** The pages of a site, as `build:web` wrote them. */
export function siteFiles(root: string, m: Manifest): Files {
  const dir = path.join(root, m.folder);
  const same = (a: string, b: string) => {
    const read = (p: string) => (has(dir, p) ? fs.readFileSync(path.join(dir, p)) : null);
    const [x, y] = [read(a), read(b)];
    return x && y ? x.equals(y) : x === y;
  };
  if (!['view.js', 'view.css'].every((f) => same(`build/${f}`, `web/${f}`))) throw new PackError('The site’s pages are older than its build. Run npm run build:web again.');
  return checked(new Map(walk(path.join(dir, 'web')).map((p) => [p, fs.readFileSync(path.join(dir, 'web', p))])), 'the site’s web folder');
}

/** A server's folder as it is uploaded to be built: no dot files, links or `node_modules`, and nothing secret. */
export function serverFiles(root: string, m: Manifest): Files {
  const dir = path.join(root, m.folder);
  return checked(new Map(walk(dir).map((p) => [p, fs.readFileSync(path.join(dir, p))])), m.folder, false);
}

/** Those of the files that can be run as programs, which the copy keeps. */
export const executables = (root: string, m: Manifest, files: Files): string[] => [...files.keys()].filter((p) => fs.statSync(path.join(root, m.folder, p)).mode & 0o111);

/** An app's own files, by the path the page loads them at: its build first, as the desktop serves them. */
export function appFiles(root: string, m: Manifest): Files {
  const dir = path.join(root, m.folder);
  const built = path.join(dir, 'build');
  const hasBuild = has(built, m.entry);
  const files: Files = new Map();
  for (const rel of walk(dir, NOT_SERVED_DIRS)) {
    if (SECRET.test(rel) || ASSET.test(rel) || (!hasBuild && CODE.test(rel) && !NOT_SERVED.test(path.posix.basename(rel)))) files.set(rel, fs.readFileSync(path.join(dir, rel)));
  }
  if (hasBuild) for (const rel of walk(built)) if (SECRET.test(rel) || CODE.test(rel) || ASSET.test(rel)) files.set(rel, fs.readFileSync(path.join(built, rel)));
  if (!files.has(m.entry)) throw new PackError(`${m.name} has no ${m.entry}. Build it first.`);
  const clash = WRITTEN.find((n) => files.has(n));
  if (clash) throw new PackError(`${m.name} has a ${clash}, a name the page uses. Rename it.`);
  return checked(files, 'the app’s folder');
}

/** The icon names an app's code could ask for: the page has no Helenite to draw them. */
export function iconNames(files: Files): string[] {
  const names = new Set(['menu']);
  for (const [p, bytes] of files) {
    if (/\.m?js$/i.test(p)) for (const m of bytes.toString('utf8').matchAll(/["'`]([a-z][a-z0-9]*(?:-[a-z0-9]+)*)["'`]/g)) names.add(m[1]!);
  }
  return [...names].sort();
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const GATE_CSS = `
#app:has(> .deploy-gate) { display: grid; place-items: center; min-height: 100vh; }
.deploy-gate { max-width: 24rem; padding: var(--size-4-6); text-align: center; overflow-wrap: anywhere; }
.deploy-gate p { color: var(--text-muted); }
`;

/** The page of an app: the shell, the app's files, and nothing of the project's notes or settings. */
export function appPage(m: Manifest, files: Files, page: PageConfig, shell: { script: string; styles: string }): Files {
  const href = (p: string) => escape(`/${p.split('/').map(encodeURIComponent).join('/')}`);
  const index = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escape(page.title)}</title>
<link rel="stylesheet" href="/helenite.css">
${m.style && files.has(m.style) ? `<link rel="stylesheet" href="${href(m.style)}">\n` : ''}<script type="application/json" id="deploy-page">${JSON.stringify(page).replace(/</g, '\\u003c')}</script>
<script type="module" src="/web.js"></script>
</head>
<body>
<div id="app"></div>
<noscript>This app needs JavaScript.</noscript>
</body>
</html>
`;
  return new Map([...files, ['index.html', Buffer.from(index)], ['web.js', Buffer.from(shell.script)], ['helenite.css', Buffer.from(shell.styles + GATE_CSS)]]);
}

/** One hash for a set of files, to tell whether they changed since they were put online. */
export const filesHash = (files: Files): string => hash([...files].map(([p, b]) => `${p}\0${hash(b)}`).sort().join('\n'));

export function writeFiles(dir: string, files: Files): void {
  for (const [p, bytes] of files) {
    const to = path.join(dir, p);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, bytes);
  }
}

/** The app's note patterns as the access rules take them. */
export const access = (m: Manifest) => ({ read: patternSource(m.read), write: patternSource(m.write) });
