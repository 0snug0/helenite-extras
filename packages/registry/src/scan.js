// The registry's checks: one item's files in, what index.json says about it out. Nothing here reads the disk or the
// network, and nothing runs the item's code (scripts/registry/ fetches the files). No Node or DOM calls.
import { APP_PERMISSIONS, appCapabilities, capability, frontmatter, pluginCapabilities, remoteStyleHosts } from './capabilities.js';
import { detectCode, isMinified, stripSourceMap } from './detect.js';
import { validateEntry } from './entry.js';
import { heleniteSignal, rangeOf } from './range.js';
import { isText } from './rules.js';
import { findSecrets } from './secrets.js';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const WARN_BYTES = 2 * 1024 * 1024;
/** The most of a README that index.json holds, in characters. */
export const MAX_README = 8000;
const STALE_MS = 365 * 24 * 60 * 60 * 1000;
const SCRIPT = /\.(js|mjs|cjs|jsx|ts|tsx)$/;
const REQUIRED = { plugin: ['manifest.json', 'main.js'], theme: ['manifest.json', 'theme.css'], app: ['app.md'], 'design-system': [] };
/** What the code can be seen to use, by what has to be declared for it. */
const DECLARABLE = { plugin: ['network', 'shell', 'files', 'eval', 'vault'], app: ['network', 'files', 'eval', 'vault', 'folders'] };
const LABEL = { network: 'the network', shell: 'the shell', files: 'the file system', eval: 'eval', vault: 'the project’s files', folders: 'folders outside the project' };

const fail = (rule, message, file = null) => ({ level: 'fail', rule, message, file });
const warn = (rule, message, file = null) => ({ level: 'warn', rule, message, file });
const base = (name) => name.slice(name.lastIndexOf('/') + 1);

function parseManifest(file, findings) {
  try {
    const json = JSON.parse(file.text);
    if (json && typeof json === 'object' && !Array.isArray(json)) return json;
    findings.push(fail('bad-manifest', 'manifest.json is not an object.', file.name));
  } catch {
    findings.push(fail('bad-manifest', 'manifest.json is not JSON.', file.name));
  }
  return null;
}

/** The item's manifest: its version, the Helenite it needs and what it declares. */
function readManifest(entry, byName, findings) {
  const out = { version: null, minHelenite: null, range: null, declared: [], permissions: true };
  const file = byName.get(entry.kind === 'app' ? 'app.md' : 'manifest.json');
  if (!file || file.text === null) return out;
  let manifest;
  if (entry.kind === 'app') {
    try {
      manifest = frontmatter(file.text);
    } catch (e) {
      findings.push(fail('bad-manifest', `app.md ${e.message.split('\n')[0]}.`, file.name));
      return out;
    }
  } else if (!(manifest = parseManifest(file, findings))) return out;

  const need = entry.kind === 'app' ? ['id', 'name', 'version'] : entry.kind === 'plugin' ? ['id', 'name', 'version'] : ['name', 'version'];
  const missing = need.filter((k) => !isText(manifest[k]));
  if (entry.kind === 'app' && manifest['helenite-app'] === undefined) missing.unshift('helenite-app');
  if (entry.kind === 'app' && !(Array.isArray(manifest.views) && manifest.views.length)) missing.push('views');
  if (missing.length) findings.push(fail('bad-manifest', `${file.name} is missing ${missing.join(', ')}.`, file.name));
  if (entry.kind !== 'theme' && isText(manifest.id) && manifest.id !== entry.id) findings.push(fail('id-mismatch', `${file.name} has id "${manifest.id}", the entry "${entry.id}".`, file.name));
  out.version = isText(manifest.version) ? manifest.version : null;
  const min = manifest.minAppVersion ?? manifest.minHelenite;
  out.minHelenite = isText(min) ? min : null;
  out.range = rangeOf(manifest);

  if (entry.kind === 'plugin') {
    const { capabilities, problem } = pluginCapabilities(manifest);
    if (problem) findings.push(fail('bad-manifest', `manifest.json: ${problem}.`, file.name));
    out.declared = capabilities;
    out.permissions = manifest.permissions !== undefined;
  } else if (entry.kind === 'app') {
    out.declared = appCapabilities(manifest);
    const unknown = [manifest.permissions ?? []].flat().filter((p) => !APP_PERMISSIONS.includes(p));
    if (unknown.length) findings.push(fail('bad-manifest', `app.md: unknown permission: ${unknown.map(String).join(', ')}.`, file.name));
    // A provider's or a consumer's contracted files are vault access too.
    if (manifest.uses?.files || manifest.provides?.files) out.contracts = true;
    for (const view of Array.isArray(manifest.views) ? manifest.views : []) {
      for (const need of [view?.entry, view?.style].filter(isText)) {
        if (!byName.has(need) && !(entry.repo && byName.has(base(need)))) findings.push(fail('missing-file', `A view names ${need}, which is not among the files.`, file.name));
      }
    }
  }
  return out;
}

/** What the files themselves show: capabilities seen, secrets, minified scripts. */
function readFiles(entry, files, findings) {
  const seen = new Map();
  let minified = null;
  for (const file of files) {
    if (file.size > MAX_FILE_BYTES) findings.push(fail('file-too-big', `${file.name} is over 25 MB.`, file.name));
    if (file.text === null) continue;
    const text = stripSourceMap(file.text);
    for (const kind of findSecrets(text)) findings.push(fail('secret', `A hard-coded ${kind}.`, file.name));
    if (entry.kind === 'theme') {
      if (file.name.endsWith('.css')) for (const host of remoteStyleHosts(text)) seen.set('network', [...(seen.get('network') ?? []), host]);
      continue;
    }
    if (!SCRIPT.test(file.name)) continue;
    if (isMinified(text)) minified ??= file.name;
    for (const id of detectCode(text, { jsx: /sx$/.test(file.name) })) if (!seen.has(id)) seen.set(id, [file.name]);
  }
  return { seen, minified };
}

/** The declared capabilities, then what the code uses that they do not cover, marked detected. */
function mergeCapabilities(entry, manifest, seen, findings) {
  if (entry.kind === 'theme') return seen.has('network') ? [capability('network', seen.get('network'), 'declared')] : [];
  const have = new Set(manifest.declared.map((c) => c.id));
  if (manifest.contracts) have.add('vault');
  // An app's `folders` permission is its way to the file system.
  if (have.has('folders')) have.add('files');
  const out = [...manifest.declared];
  const full = have.has('full-access');
  for (const id of DECLARABLE[entry.kind] ?? DECLARABLE.plugin) {
    if (!seen.has(id) || have.has(id)) continue;
    out.push(capability(id, [], 'detected'));
    if (!full) findings.push(warn('undeclared-use', `Uses ${LABEL[id]} without declaring it.`, seen.get(id)[0]));
  }
  return out;
}

/** The README as index.json holds it: text, cut at the end of a line when it is too long, or null when there is none. */
function readmeText(text) {
  if (!isText(text)) return null;
  const whole = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (whole.length <= MAX_README) return whole || null;
  const cut = whole.slice(0, MAX_README);
  const line = cut.lastIndexOf('\n');
  return (line > 0 ? cut.slice(0, line) : cut).trimEnd();
}

/**
 * @param {object} input
 * @param {object} input.entry a registry entry
 * @param {object} input.item what was read of it: `files` ({ name, size, text (null when not read), sha256 }),
 *   `license`, `released`, `changelog`, `readme`, `tests`, `hasSource`, `dependencies`, `openIssues`, `lastCommit`, and `problems`
 *   (findings the reader made)
 * @param {object} input.maintainer registry/maintainer.json
 * @param {Set<string>} input.communityIds the Obsidian community plugin ids
 * @param {Date} [input.now]
 * @param {string | null} [input.heleniteVersion] the current Helenite, which the item's `helenite` range is held against
 * @returns {import('./index.js').IndexEntry}
 */
export function scanItem({ entry, item, maintainer, communityIds, now = new Date(), heleniteVersion = null }) {
  const findings = [...(item.problems ?? [])];
  const files = item.files ?? [];
  for (const problem of validateEntry(entry, entry.id)) findings.push(fail('bad-entry', `${problem}.`, `registry/${entry.id}.json`));
  if (entry.kind === 'plugin') {
    if (entry.id.startsWith('core-')) findings.push(fail('reserved-id', 'Ids starting with "core-" are Helenite\'s own.'));
    if (communityIds.has(entry.id) && !maintainer.allowShadow.includes(entry.id)) findings.push(fail('shadows-community', `"${entry.id}" is the id of an Obsidian community plugin; it would replace it.`));
  }

  const byName = new Map(files.map((f) => [f.name, f]));
  // An item that could not be read at all already says so: do not also name each file of it.
  if (!item.unreadable) {
    const wanted = new Set([...(REQUIRED[entry.kind] ?? []), ...(entry.files ?? [])]);
    for (const name of wanted) if (!byName.has(name)) findings.push(fail('missing-file', `${name} is missing.`, name));
  }

  const manifest = readManifest(entry, byName, findings);
  const { seen, minified } = readFiles(entry, files, findings);
  const capabilities = mergeCapabilities(entry, manifest, seen, findings);
  const sizeBytes = files.reduce((n, f) => n + f.size, 0);
  const released = item.released ?? null;

  if (!item.unreadable) {
    if (capabilities.some((c) => c.id === 'full-access')) findings.push(warn('no-permissions', 'A plugin without declared permissions has full access.', 'manifest.json'));
    for (const name of item.dependencies?.vulnerable ?? []) findings.push(warn('vulnerable-dependency', `${name} has a known vulnerability.`));
    if (minified && !item.hasSource) findings.push(warn('minified', 'The code is minified and there is no source to read.', minified));
    if (!item.license) findings.push(warn('no-license', 'The repository has no license.'));
    if (released && now - new Date(released) > STALE_MS) findings.push(warn('stale', 'No release in the last 12 months.'));
    if (sizeBytes > WARN_BYTES) findings.push(warn('large', 'Over 2 MB.'));
  }

  const badge = entry.path !== undefined ? 'official' : manifest.version && maintainer.verified[entry.id] === manifest.version ? 'verified' : 'community';
  const { files: _listed, ...fields } = entry;
  return {
    ...fields,
    version: manifest.version,
    released,
    license: item.license ?? null,
    minHelenite: manifest.minHelenite,
    badge,
    capabilities,
    health: {
      sizeBytes,
      dependencies: item.dependencies ?? null,
      lastRelease: released,
      tests: Boolean(item.tests),
      // Signals: each is worked out here or by the reader, and none is read from the entry file. null is "not checked".
      helenite: heleniteSignal(manifest.range, heleniteVersion),
      openIssues: Number.isInteger(item.openIssues) && item.openIssues >= 0 ? item.openIssues : null,
      lastCommit: isText(item.lastCommit) ? item.lastCommit : null,
      builtFromSource: entry.path !== undefined && !item.unreadable ? true : null,
    },
    findings,
    changelog: item.changelog ?? [],
    readme: readmeText(item.readme),
    files: Object.fromEntries(files.filter((f) => f.sha256).map((f) => [f.name, f.sha256])),
  };
}
