// A project folder as the registry sees it: which of its files a release holds, the entry they make and what the checks
// say. Plugin Studio's Publish page and `create-helenite --submit` both use it, so they agree. No Node or DOM calls:
// the caller lists the folder and reads its files.
import { kindOf } from '../../plugin-studio/src/check/index.js';
import { frontmatter } from './capabilities.js';
import { isHttpsUrl } from './entry.js';
import { CATEGORIES, ID, ROOTS, isText } from './rules.js';
import { scanItem } from './scan.js';

/** plugin, app, theme, or code (a folder with nothing to list). */
export const projectKind = (paths) => kindOf(paths);

const READABLE = /(^|\/)(app\.md|manifest\.json)$|\.(js|mjs|css)$/;
const TEST = /(^|\/)(tests?|__tests__|__mocks__)\/|\.(test|spec)\.[^/]+$/;
const NOT_SHIPPED = /(^|\/)(node_modules|\.[^/]*)(\/|$)|\.d\.ts$|\.config\.[a-z]+$/;
const LICENSE = /^(licen[sc]e|copying)(\.|$)/i;

const shipped = (paths) => paths.filter((p) => READABLE.test(p) && !TEST.test(p) && !NOT_SHIPPED.test(p));
const under = (paths, dir) => paths.filter((p) => p.startsWith(`${dir}/`)).map((p) => ({ name: p.slice(dir.length + 1), path: p }));
const plain = (paths) => paths.map((p) => ({ name: p, path: p }));

/**
 * The files a release of this project holds, of the ones both readers may read: `{ name }` as the release has it,
 * `{ path }` in the folder. `root` is the folder they were built into ('' for the project's own), and `built` is false
 * when there is source and nothing built from it.
 * @param {string[]} paths every file of the project, relative to its folder
 * @param {'plugin'|'app'|'theme'|'code'} kind
 */
export function releaseFiles(paths, kind) {
  const all = shipped(paths);
  const has = (p) => paths.includes(p);
  const only = (...names) => plain(all.filter((p) => names.includes(p)));
  const result = (files, root = '', built = true) => ({ files: files.sort((a, b) => (a.name < b.name ? -1 : 1)), root, built });
  if (kind === 'plugin') {
    if (has('dist/main.js')) return result(under(all, 'dist'), 'dist');
    return has('main.js') ? result(only('manifest.json', 'main.js', 'styles.css', 'accounts.js')) : result(only('manifest.json'), '', false);
  }
  if (kind === 'theme') return result(only('manifest.json', 'theme.css'));
  if (kind !== 'app') return result([]);
  if (has('build/view.js')) return result([...only('app.md'), ...under(all, 'build')], 'build');
  const source = paths.some((p) => p.startsWith('src/'));
  if (source && !has('view.js')) return result(only('app.md'), '', false);
  if (source) return result([...only('app.md', 'view.js', 'view.css'), ...plain(all.filter((p) => p.startsWith('jobs/')))]);
  return result(plain(all.filter((p) => !p.startsWith('setup/'))));
}

const bytes = (text) => new TextEncoder().encode(text).length;

/**
 * Reads what the checks need of a project.
 * @param {{ paths: string[], read: (path: string) => Promise<string>, license?: string | null }} input `license` is the
 *   one of a folder above (an item in helenite-extras has the repository's), used when the project names none.
 */
export async function readProject({ paths, read, license = null }) {
  const kind = projectKind(paths);
  const release = releaseFiles(paths, kind);
  const text = async (path) => (paths.includes(path) ? read(path).catch(() => null) : null);
  const manifestPath = kind === 'app' ? 'app.md' : 'manifest.json';
  const [manifestText, packageText, ...texts] = await Promise.all([text(manifestPath), text('package.json'), ...release.files.map((f) => text(f.path))]);
  let named = null;
  try {
    const { license: value } = JSON.parse(packageText);
    if (typeof value === 'string' && value !== 'UNLICENSED') named = value;
  } catch {
    // No package.json, or not JSON: it names no license.
  }
  return {
    kind,
    release,
    manifest: manifestOf(kind, manifestText),
    files: release.files.map((f, i) => ({ name: f.name, size: texts[i] === null ? 0 : bytes(texts[i]), text: texts[i] })),
    license: paths.find((p) => LICENSE.test(p)) ?? named ?? license,
    tests: paths.some((p) => TEST.test(p) && !/(^|\/)node_modules\//.test(p)),
    hasSource: paths.some((p) => p.startsWith('src/') || /(?<!\.d)\.(ts|tsx|jsx)$/.test(p)),
  };
}

/** The fields a listing takes from app.md or manifest.json; {} when there is none that can be read. */
export function manifestOf(kind, text) {
  if (text === null || text === undefined) return {};
  try {
    const data = kind === 'app' ? frontmatter(text) : JSON.parse(text);
    return Object.fromEntries(['id', 'name', 'version', 'description', 'author'].filter((k) => isText(data?.[k])).map((k) => [k, data[k].trim()]));
  } catch {
    return {};
  }
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const themeId = slug;

const REPO = /^(?!\.\.?\/)[A-Za-z0-9_.-]+\/(?!\.\.?$)[A-Za-z0-9_.-]+$/;

/**
 * What the listing's own fields lack, by field: repository, author, category, screenshots. An item of helenite-extras
 * (`inRepo`) has no repository field.
 */
export function formErrors({ repo, author, category, screenshots = [] }, { inRepo = false } = {}) {
  const errors = {};
  if (!inRepo && !isText(repo)) errors.repo = 'Required.';
  else if (!inRepo && !REPO.test(repo.trim())) errors.repo = 'Write it as owner/name.';
  if (!isText(author)) errors.author = 'Required.';
  if (!CATEGORIES.includes(category)) errors.category = 'Choose a category.';
  if (!screenshots.every(isHttpsUrl)) errors.screenshots = 'Each link must start with https://.';
  return errors;
}

/**
 * The entry this project makes. `inRepo` is its folder relative to helenite-extras when it is listed by folder
 * (under catalog/ or templates/); anything else is listed by `repo`.
 * @param {object} input `project` is readProject's result, `folder` the folder's name, `values` the listing's fields
 */
export function buildEntry({ project, folder, values = {}, inRepo = null }) {
  const { kind, manifest, release } = project;
  const id = kind === 'theme' ? slug(manifest.name ?? folder) : manifest.id ?? slug(manifest.name ?? folder);
  const entry = { id, name: manifest.name ?? folder, kind, description: manifest.description ?? '', author: values.author?.trim() ?? '' };
  if (values.category) entry.categories = [values.category];
  if (inRepo) {
    entry.path = release.root ? `${inRepo}/${release.root}` : inRepo;
    entry.files = release.files.map((f) => f.name);
  } else entry.repo = values.repo?.trim() ?? '';
  if (values.screenshots?.length) entry.screenshots = [...values.screenshots];
  return entry;
}

/** Whether a folder of helenite-extras is listed by folder rather than by repository. */
export const listedByFolder = (folder) => ROOTS.some((root) => folder.startsWith(root));

/**
 * A listed entry with only what was given changed, so `files`, further `categories` and `deprecated` stay. An empty
 * `screenshots` list removes them.
 */
export function mergeEntry(listed, { repo, author, category, screenshots } = {}) {
  const entry = { ...listed };
  if (repo && listed.repo !== undefined) entry.repo = repo;
  if (author) entry.author = author;
  const categories = listed.categories ?? [];
  if (category && !categories.includes(category)) entry.categories = [category, ...categories.slice(1)];
  if (screenshots?.length) entry.screenshots = [...screenshots];
  else if (screenshots) delete entry.screenshots;
  return entry;
}

/**
 * The registry's checks on a project, as the pull request will run them. A repository, author or link the form has not
 * got right is stood in for: the form marks those itself.
 * @param {object} input `communityIds` are Obsidian's plugin ids (empty when unread or the id is listed already)
 */
export function scanProject({ project, entry, communityIds = new Set() }) {
  const scanned = { ...entry };
  if (!isText(scanned.author)) scanned.author = 'Author';
  if (scanned.path === undefined && !REPO.test(scanned.repo ?? '')) scanned.repo = 'owner/name';
  if (scanned.screenshots && !scanned.screenshots.every(isHttpsUrl)) delete scanned.screenshots;
  if (!ID.test(scanned.id)) scanned.id = 'item';
  const { built } = project.release;
  const item = {
    files: project.files,
    license: project.license,
    tests: project.tests,
    hasSource: project.hasSource,
    // Without the built files, naming each missing one would say the same thing again.
    unreadable: !built,
    problems: built ? [] : [{ level: 'fail', rule: 'not-built', message: 'Build the project first.', file: null }],
  };
  return scanItem({ entry: scanned, item, maintainer: { verified: {}, allowShadow: [] }, communityIds });
}

/** -1, 0 or 1 for two versions such as 2.1.0 or 1.0.0-beta.2. A pre-release is before its release. */
export function compareVersions(a, b) {
  const parts = (v) => {
    const [main, ...pre] = String(v).replace(/^v/, '').split('+')[0].split('-');
    return { main: main.split('.').map((n) => Number.parseInt(n, 10) || 0), pre: pre.join('-') };
  };
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < Math.max(x.main.length, y.main.length); i++) {
    const d = (x.main[i] ?? 0) - (y.main[i] ?? 0);
    if (d) return Math.sign(d);
  }
  if (x.pre === y.pre) return 0;
  if (!x.pre || !y.pre) return x.pre ? -1 : 1;
  return x.pre.localeCompare(y.pre, 'en', { numeric: true }) < 0 ? -1 : 1;
}
