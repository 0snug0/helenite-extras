// Reads a `repo` entry: its latest release's files, and from the released source its lockfile, license and tree.
// It only downloads and reads. A missing repository or release is a finding; a rate limit or an outage throws, so a
// half-read registry is never published.
import { LOCKFILES, MAX_FILE_BYTES, lockedPackages } from '../../packages/registry/src/index.js';
import { README, scanned } from './files.mjs';

const API = 'https://api.github.com';
const MAX_ASSETS = 100;
const MAX_RELEASE_BYTES = 100 * 1024 * 1024;
/** Answers about one repository, which would be the same tomorrow: it is blocked, gone or taken down. */
const REFUSED = [403, 410, 451];

const unreadable = (rule, message) => ({ files: [], unreadable: true, problems: [{ level: 'fail', rule, message, file: null }], packages: null });

class Refused extends Error {}

const rateLimited = (res) => res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after');

async function get(fetch, url, headers) {
  const res = await fetch(url, { headers });
  if (res.status === 404) return null;
  if (res.ok) return res;
  const message = `${url} answered ${res.status}`;
  throw REFUSED.includes(res.status) && !rateLimited(res) ? new Refused(message) : new Error(message);
}

/**
 * A signal the Hub shows beside the checks: an answer or null ("not checked"). Unlike the release files, a rate limit
 * or an outage here must not stop the index.
 */
async function signal(fetch, url, headers, read, body = 'json') {
  try {
    const res = await fetch(url, { headers });
    return res.ok ? (read(await res[body]()) ?? null) : null;
  } catch {
    return null;
  }
}

export async function readRepo(entry, options) {
  try {
    return await readRelease(entry, options);
  } catch (e) {
    if (e instanceof Refused) return unreadable('unreachable', `${e.message}.`);
    throw e;
  }
}

async function readRelease(entry, { fetch, token }) {
  const auth = token ? { authorization: `Bearer ${token}` } : {};
  const api = (path, accept = 'application/vnd.github+json') => get(fetch, `${API}/repos/${entry.repo}${path}`, { accept, 'user-agent': 'helenite-registry', ...auth });
  const json = async (path) => (await api(path))?.json() ?? null;

  const repo = await json('');
  if (!repo) return unreadable('repo-not-found', `github.com/${entry.repo} was not found.`);
  const releases = ((await json('/releases?per_page=20')) ?? []).filter((r) => !r.draft && !r.prerelease);
  const latest = releases[0];
  if (!latest) return unreadable('no-release', 'The repository has no release.');

  const assets = latest.assets ?? [];
  if (assets.length > MAX_ASSETS) return unreadable('too-many-files', `The release has more than ${MAX_ASSETS} files.`);
  if (assets.reduce((n, a) => n + (a.size > MAX_FILE_BYTES ? 0 : a.size), 0) > MAX_RELEASE_BYTES) return unreadable('release-too-big', 'The release is over 100 MB.');
  const files = [];
  for (const asset of assets) {
    if (asset.size > MAX_FILE_BYTES) {
      files.push(scanned(asset.name, null, asset.size));
      continue;
    }
    // A public download: the token is not sent to it.
    const res = await get(fetch, asset.browser_download_url, { 'user-agent': 'helenite-registry' });
    if (res) files.push(scanned(asset.name, Buffer.from(await res.arrayBuffer())));
  }

  const ref = encodeURIComponent(latest.tag_name);
  const tree = ((await json(`/git/trees/${ref}?recursive=1`))?.tree ?? []).map((t) => t.path);
  const problems = [];
  let packages = null;
  const lock = LOCKFILES.find((f) => tree.includes(f));
  if (lock) {
    const res = await api(`/contents/${lock}?ref=${ref}`, 'application/vnd.github.raw+json');
    try {
      if (res) packages = lockedPackages(lock, await res.text());
    } catch {
      problems.push({ level: 'warn', rule: 'bad-lockfile', message: `${lock} could not be read, so dependencies were not checked.`, file: lock });
    }
  }
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'helenite-registry', ...auth };
  // Issues only: a repository's own open_issues_count counts pull requests too.
  const issues = `${API}/search/issues?q=${encodeURIComponent(`repo:${entry.repo} is:issue is:open`)}&per_page=1`;
  const openIssues = repo.has_issues === false ? null : await signal(fetch, issues, headers, (found) => (Number.isInteger(found.total_count) ? found.total_count : null));
  const lastCommit = await signal(fetch, `${API}/repos/${entry.repo}/commits?per_page=1`, headers, (commits) => commits[0]?.commit?.committer?.date);
  const named = tree.find((p) => README.test(p));
  const raw = { ...headers, accept: 'application/vnd.github.raw+json' };
  const readme = named ? await signal(fetch, `${API}/repos/${entry.repo}/contents/${named}?ref=${ref}`, raw, (text) => text, 'text') : null;
  return {
    files,
    problems,
    readme,
    openIssues,
    lastCommit,
    license: repo.license?.spdx_id ?? repo.license?.name ?? null,
    released: latest.published_at ?? null,
    changelog: releases.map((r) => ({ version: r.tag_name.replace(/^v/, ''), date: r.published_at ?? null, notes: String(r.body ?? '').slice(0, 2000) })),
    tests: tree.some((p) => /(^|\/)(tests?|__tests__)\/|\.(test|spec)\./.test(p)),
    hasSource: tree.some((p) => p.startsWith('src/') || /(?<!\.d)\.(ts|tsx|jsx)$/.test(p)),
    packages,
  };
}
