// create-helenite --submit <dir>: runs the Community Hub registry's checks on a project and prints its entry file and
// the GitHub link that adds it (the pull request). Until then it only reads: the folder, the listed entry file, the
// Hub's list of Obsidian ids and, for an item in its own repository, that repository's latest release. With the GitHub
// CLI (`gh`) installed it offers to open the pull request itself, and does so only after a yes (or --yes). The rules
// are packages/registry's, the ones Plugin Studio's Publish page uses (vendor/registry.mjs in a packed copy).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const REGISTRY = '0snug0/helenite-extras';
const [OWNER, NAME] = REGISTRY.split('/');
const RAW = `https://raw.githubusercontent.com/${REGISTRY}/main/registry`;

async function rules() {
  const own = join(here, '../registry/src/index.js');
  const saved = join(here, 'vendor/registry.mjs');
  const file = existsSync(own) ? own : saved;
  if (!existsSync(file)) throw new Error(`${saved} is missing. Run create-helenite from a helenite-extras checkout, or pack it with pnpm pack (which writes vendor/).`);
  return import(pathToFileURL(file));
}

/** Every file under `dir` as a posix path, links and installed packages left out. */
function list(dir, root = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.isSymbolicLink() || e.name === 'node_modules' || e.name === '.git') return [];
    const at = join(dir, e.name);
    return e.isDirectory() ? list(at, root) : [relative(root, at).split(sep).join('/')];
  });
}

/** The folder's path inside helenite-extras, and that checkout's license, or null outside one. */
function inHeleniteExtras(dir) {
  for (let up = dirname(dir); up !== dirname(up); up = dirname(up)) {
    try {
      if (JSON.parse(readFileSync(join(up, 'package.json'), 'utf8')).name !== 'helenite-extras') continue;
    } catch {
      continue;
    }
    return { rel: relative(up, dir).split(sep).join('/'), license: readdirSync(up).find((f) => /^(licen[sc]e|copying)(\.|$)/i.test(f)) ?? null };
  }
  return null;
}

/** `owner/name` of the folder's `origin` remote, when it is on GitHub. */
function originRepo(dir) {
  try {
    const url = execFileSync('git', ['-C', dir, 'config', '--get', 'remote.origin.url'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return /github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(url)?.[1] ?? null;
  } catch {
    return null;
  }
}

/** `{ status, body }` of a JSON request; `status` 0 when nothing answered. */
async function getJson(fetch, url, headers) {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
    return { status: res.status, body: res.ok ? await res.json() : null };
  } catch {
    return { status: 0, body: null };
  }
}

/**
 * What the pull request check would not find in the repository's latest release. `notes` says when it could not look.
 */
async function releaseFindings(fetch, entry, project, token) {
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'create-helenite', ...(token ? { authorization: `Bearer ${token}` } : {}) };
  const { status, body } = await getJson(fetch, `https://api.github.com/repos/${entry.repo}/releases?per_page=20`, headers);
  const fail = (rule, message) => ({ findings: [{ level: 'fail', rule, message, file: null }], notes: [] });
  if (status === 404) return fail('repo-not-found', `github.com/${entry.repo} was not found.`);
  if (!Array.isArray(body)) return { findings: [], notes: [`The releases of ${entry.repo} were not checked: GitHub did not answer.`] };
  const latest = body.find((r) => !r.draft && !r.prerelease);
  const wanted = project.kind === 'plugin' ? ['manifest.json', 'main.js'] : project.kind === 'theme' ? ['manifest.json', 'theme.css'] : ['app.md', ...project.release.files.map((f) => basename(f.name)).filter((n) => n === 'view.js' || n === 'view.css')];
  if (!latest) return fail('no-release', `${entry.repo} has no GitHub release: publish one with ${wanted.join(', ')}.`);
  const have = new Set((latest.assets ?? []).map((a) => a.name));
  const missing = wanted.filter((n) => !have.has(n));
  if (missing.length) return fail('missing-release-file', `The latest release, ${latest.tag_name}, lacks ${missing.join(', ')}: attach ${missing.length > 1 ? 'them' : 'it'} to the release.`);
  return { findings: [], notes: [] };
}

/** The GitHub CLI when it is installed, else null. */
function findGh() {
  try {
    execFileSync('gh', ['--version'], { stdio: 'ignore' });
    return 'gh';
  } catch {
    return null;
  }
}

/** A yes typed at the terminal. Anything else, or no terminal to ask at, is a no. */
async function askAtTerminal(question) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return false;
  const line = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return /^y(es)?$/i.test((await line.question(question)).trim());
  } finally {
    line.close();
  }
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * Opens the pull request with `gh`, through GitHub's API (nothing is cloned): a fork of the registry, a branch on it
 * at the registry's main, the entry file on that branch, then `gh pr create`. Run again, it moves the same branch, so
 * an open pull request is updated. Returns the pull request's link; throws with gh's own words when a step fails.
 * @param {string} bin the gh command
 * @param {{ id: string, name: string, json: string, listed: boolean, wait?: number }} change
 */
async function openPullRequest(bin, { id, name, json, listed, wait = 2000 }) {
  const gh = (...args) => {
    try {
      return execFileSync(bin, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    } catch (e) {
      throw new Error(String(e.stderr || e.message).trim().split('\n')[0]);
    }
  };
  const login = gh('api', 'user', '--jq', '.login');
  // The registry's own maintainer has no fork: the branch goes on the repository itself.
  const own = login === OWNER;
  const fork = own ? REGISTRY : `${login}/${NAME}`;
  if (!own) gh('repo', 'fork', REGISTRY, '--clone=false');
  const sha = gh('api', `repos/${REGISTRY}/git/ref/heads/main`, '--jq', '.object.sha');
  const branch = `registry-${id}`;
  // A fork made a moment ago is not there at once.
  for (let tries = 0; ; tries++) {
    try {
      gh('api', `repos/${fork}/git/refs`, '-f', `ref=refs/heads/${branch}`, '-f', `sha=${sha}`);
      break;
    } catch (e) {
      if (/already exists/i.test(e.message)) {
        gh('api', '-X', 'PATCH', `repos/${fork}/git/refs/heads/${branch}`, '-f', `sha=${sha}`, '-F', 'force=true');
        break;
      }
      if (own || tries >= 5) throw e;
      await sleep(wait);
    }
  }
  const file = `repos/${fork}/contents/registry/${id}.json`;
  let had = null;
  try {
    had = gh('api', `${file}?ref=${branch}`, '--jq', '.sha');
  } catch {
    // Not listed yet: the file is new.
  }
  const title = `${had || listed ? 'Update' : 'Add'} ${name} (${id}) in the registry`;
  gh('api', '-X', 'PUT', file, '-f', `message=${title}`, '-f', `content=${Buffer.from(json).toString('base64')}`, '-f', `branch=${branch}`, ...(had ? ['-f', `sha=${had}`] : []));
  const body = `registry/${id}.json, written by \`create-helenite --submit\` after its checks passed. The pull request runs the same checks.`;
  try {
    return gh('pr', 'create', '--repo', REGISTRY, '--base', 'main', '--head', own ? branch : `${login}:${branch}`, '--title', title, '--body', body);
  } catch (e) {
    // The branch already has one, which the new commit is now part of: gh names it.
    const open = /already exists:?\s*(https:\/\/\S+)/.exec(e.message);
    if (open) return open[1];
    throw e;
  }
}

/**
 * @param {string} dir the project's folder
 * @param {{ repo?: string, author?: string, category?: string, screenshots?: string[] }} given the flags
 * @param {{ fetch?: typeof fetch, log?: (line: string) => void, token?: string, gh?: string | null, yes?: boolean, ask?: (question: string) => Promise<boolean>, wait?: number }} [io]
 *   `gh` is the GitHub CLI's command (null: there is none; left out: `gh` when it is installed), `yes` skips the
 *   question, and `ask` is the question itself (at the terminal unless given).
 * @returns {Promise<number>} the exit code: 0 with a link printed or the pull request opened, 1 when something is to fix
 */
export async function submit(dir, given, { fetch = globalThis.fetch, log = console.log, token = process.env.GITHUB_TOKEN, gh, yes = false, ask = askAtTerminal, wait } = {}) {
  const registry = await rules();
  const root = resolve(dir);
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new Error(`${dir} is not a folder.`);
  const folder = realpathSync(root);
  const paths = list(folder);
  const repo = inHeleniteExtras(folder);
  const inRepo = repo && registry.listedByFolder(repo.rel) ? repo.rel : null;
  const project = await registry.readProject({ paths, read: async (p) => readFileSync(join(folder, p), 'utf8'), license: inRepo ? repo.license : null });
  if (project.kind === 'code') throw new Error(`${dir} has nothing to list: it needs an app.md or a manifest.json.`);

  const name = basename(folder);
  const { id } = registry.buildEntry({ project, folder: name, inRepo });
  if (!registry.ID.test(id)) throw new Error(`"${id}" is not an id: use lowercase letters, digits and hyphens in the manifest.`);

  // The listed entry file decides whether this is a new listing or a change to one.
  const asked = await getJson(fetch, `${RAW}/${id}.json`, { 'user-agent': 'create-helenite' });
  const listed = asked.status === 200 ? asked.body : null;
  const offline = asked.status !== 200 && asked.status !== 404;
  const notes = [];
  if (offline) notes.push('Could not check whether this is listed already.');

  let entry;
  if (listed) entry = registry.mergeEntry(listed, given);
  else {
    const origin = inRepo ? null : given.repo ?? originRepo(folder);
    const values = { ...given, repo: origin ?? '', author: given.author ?? (inRepo ? project.manifest.author : origin?.split('/')[0]) ?? '' };
    entry = registry.buildEntry({ project, folder: name, values, inRepo });
  }

  const ids = await getJson(fetch, `${registry.HUB_URL}community-ids.json`, { 'user-agent': 'create-helenite' });
  const communityIds = new Set(!listed && Array.isArray(ids.body) ? ids.body : []);
  if (!listed && project.kind === 'plugin' && !Array.isArray(ids.body)) notes.push(`Obsidian id ${id}: not checked.`);

  const findings = registry.scanProject({ project, entry, communityIds }).findings;
  if (entry.repo !== undefined && /^[\w.-]+\/[\w.-]+$/.test(entry.repo)) {
    const release = await releaseFindings(fetch, entry, project, token);
    findings.push(...release.findings);
    notes.push(...release.notes);
  }
  // What the flags or the listed file left out or got wrong.
  const errors = registry.formErrors({ repo: entry.repo, author: entry.author, category: listed ? entry.categories?.[0] : given.category, screenshots: entry.screenshots }, { inRepo: entry.path !== undefined });
  const FLAG = { repo: '--repo owner/name', author: '--author "Name"', category: `--category, one of: ${registry.CATEGORIES.join(', ')}`, screenshots: '--screenshot: each link must start with https://' };
  for (const key of Object.keys(errors)) findings.push({ level: 'fail', rule: 'bad-entry', message: `${errors[key]} Pass ${FLAG[key]}.`, file: null });

  const failed = findings.some((f) => f.level === 'fail');
  // A manifest's text must not start a line of its own.
  const line = (text) => log(text.replace(/[\x00-\x1f\x7f\u2028\u2029]+/g, ' '));
  line(`${entry.name} ${project.manifest.version ?? '(no version)'} (${id})`);
  for (const f of findings) line(`  ${registry.LEVELS[f.level].text}: ${registry.ruleName(f.rule)}${f.file ? ` (${f.file})` : ''}: ${f.message}`);
  for (const note of notes) line(`  ${note}`);
  if (failed) {
    log('\nFix the failed checks, then run this again.');
    return 1;
  }

  const json = `${JSON.stringify(entry, null, 2)}\n`;
  const edit = `https://github.com/${REGISTRY}/edit/main/registry/${id}.json`;
  log(`\nregistry/${id}.json:\n\n${json}`);
  // Offline, whether it is listed is unknown, and gh could not reach GitHub either.
  const bin = offline ? null : gh === undefined ? findGh() : gh;
  let refused = false;
  if (bin && (yes || (await ask(`Open the pull request on ${REGISTRY} with gh, from your GitHub account? [y/N] `)))) {
    try {
      log(`The pull request is open:\n${await openPullRequest(bin, { id, name: entry.name, json, listed: Boolean(listed), wait })}`);
      return 0;
    } catch (e) {
      refused = true;
      line(`gh could not open the pull request: ${e.message}`);
    }
  }
  if (listed) log(`This is listed already. Open the file, replace its text with the JSON above and propose the change (a pull request):\n${edit}`);
  else {
    log(`Open this link and propose the new file (a pull request):\nhttps://github.com/${REGISTRY}/new/main?filename=registry/${id}.json&value=${encodeURIComponent(json)}`);
    if (offline) log(`If it is listed already, edit the file instead:\n${edit}`);
  }
  return refused ? 1 : 0;
}
