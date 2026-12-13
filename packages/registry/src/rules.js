// The rules an item's description follows, in registry/<id>.json and in catalog.json. No Node or DOM calls.
export const KINDS = ['plugin', 'theme', 'app', 'design-system'];
export const ROOTS = ['catalog/', 'templates/'];
/** What `categories` may hold. */
export const CATEGORIES = ['Productivity', 'Writing', 'Media', 'Developer tools', 'Appearance', 'Integrations'];
export const ID = /^[a-z0-9][a-z0-9-]*$/;
const REPO = /^(?!\.\.?\/)[A-Za-z0-9_.-]+\/(?!\.\.?$)[A-Za-z0-9_.-]+$/;

/** A relative path inside the repository: no leading slash or drive, no empty, `.` or `..` segment, no backslash. */
export function safeRelative(p) {
  if (typeof p !== 'string' || p === '' || p.startsWith('/') || p.includes('\\') || /^[A-Za-z]:/.test(p)) return false;
  return p.split('/').every((s) => s !== '' && s !== '.' && s !== '..');
}

export const isText = (v) => typeof v === 'string' && v.trim() !== '';

/** What is wrong with the fields catalog.json and an entry file share, or null. */
export function entryProblem(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return 'not an object';
  if (typeof e.id !== 'string' || !ID.test(e.id)) return 'id must match ^[a-z0-9][a-z0-9-]*$';
  for (const k of ['name', 'description', 'author']) if (!isText(e[k])) return `${k} is required`;
  if (!KINDS.includes(e.kind)) return `kind must be one of ${KINDS.join(', ')}`;
  if ((e.path !== undefined) === (e.repo !== undefined)) return 'needs exactly one of path or repo';
  if (e.repo !== undefined) {
    if (typeof e.repo !== 'string' || !REPO.test(e.repo)) return 'repo must be owner/name';
    if (e.files !== undefined) return 'files belongs to path entries';
    return null;
  }
  if (!safeRelative(e.path) || !ROOTS.some((r) => e.path.startsWith(r))) return `path must be relative, without "..", and start with ${ROOTS.join(' or ')}`;
  if (!Array.isArray(e.files) || e.files.length === 0 || !e.files.every(safeRelative)) return 'files must be a non-empty list of relative paths without ".."';
  return null;
}

/** The fields of an entry as catalog.json holds them, in its order. The app drops everything else. */
export function catalogFields({ id, name, kind, description, author, path, repo, files }) {
  return { id, name, kind, description, author, ...(path !== undefined ? { path, files: [...files] } : { repo }) };
}
