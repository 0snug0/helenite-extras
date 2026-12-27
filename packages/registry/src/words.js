// The words the Hub and Plugin Studio's Publish page use for a finding and a capability, and the Hub's address.
// No Node or DOM calls, and no dependencies: the Hub bundles this file alone.

/** The Hub's site: index.json, community-ids.json, screenshots and the website. */
export const HUB_URL = 'https://0snug0.github.io/helenite-extras/';
export const hubEntryUrl = (id) => `${HUB_URL}?page=entry&id=${encodeURIComponent(id)}`;

const capitalize = (id) => id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, ' ');

const CAPABILITIES = { 'full-access': 'Full access', network: 'Network', shell: 'Shell', files: 'Files', eval: 'Runs code', secrets: 'Secrets', vault: 'Reads notes', connectors: 'Connectors', agent: 'Agent' };
// The most telling first: a row shows only the first few.
const ORDER = Object.keys(CAPABILITIES);

export const capabilityName = (c) => {
  if (c.id === 'vault' && /(^|; )write: /.test(c.detail)) return c.detail.startsWith('read: ') ? 'Reads and writes notes' : 'Writes notes';
  // A plugin names no notes: its permission is the whole vault.
  if (c.id === 'vault' && !c.detail) return 'Project files';
  return CAPABILITIES[c.id] ?? capitalize(c.id);
};
/** "read: a" reads as "a" beside "Reads notes"; with writing too, both words stay. */
export const capabilityDetail = (c) => (c.id === 'vault' && !c.detail.includes('; ') ? c.detail.replace(/^(read|write): /, '') : c.detail);

export const sortCapabilities = (list) => [...list].sort((a, b) => (ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99));

const RULES = {
  'bad-entry': 'Bad entry', 'bad-manifest': 'Bad manifest', 'bad-lockfile': 'Bad lockfile', 'file-too-big': 'File too big', 'id-mismatch': 'ID mismatch',
  'missing-file': 'Missing file', 'reserved-id': 'Reserved ID', secret: 'Hard-coded secret', 'shadows-community': 'Replaces a community plugin',
  large: 'Large download', minified: 'Minified code without source', 'no-license': 'No license file', 'no-permissions': 'No declared permissions',
  stale: 'No recent release', 'undeclared-use': 'Undeclared use', 'vulnerable-dependency': 'Vulnerable dependency', 'scan-error': 'Scan failed',
  'not-built': 'Not built', 'repo-not-found': 'Repository not found', 'no-release': 'No release', 'missing-release-file': 'Missing from the release',
};
export const ruleName = (rule) => RULES[rule] ?? capitalize(String(rule));

/** A finding's level, as a badge shows it. */
export const LEVELS = { fail: { text: 'Failed', tone: 'danger' }, warn: { text: 'Warning', tone: 'warning' } };
