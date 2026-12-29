// Which notes carry which tag. Pure: it reads plain data shaped as `metadataCache` gives it.

export interface NoteInput {
  path: string;
  name: string;
  mtime: number;
  cache: {
    tags?: { tag: string; position: { start: { line: number } } }[];
    frontmatter?: Record<string, unknown>;
  } | null;
}

export interface TaggedNote {
  path: string;
  name: string;
  mtime: number;
  /** The lines of the text with the tag, first first. Empty when only the properties name it. */
  lines: number[];
}

export interface Tag {
  /** Lower case, without `#`: `#Trip` and `#trip` are one tag. */
  key: string;
  /** As first written. */
  name: string;
  /** The notes with this tag or one under it, each once, newest first. */
  notes: TaggedNote[];
}

export type TagIndex = Map<string, Tag>;

/** Agents' session notes are not the user's own. */
const skipped = (path: string) => path.startsWith('Chats/');

/** A tag as written in text or in a property, without `#` and stray slashes; '' when it is no tag. */
function clean(raw: string): string {
  const name = raw.trim().replace(/^#/, '').split('/').filter(Boolean).join('/');
  return !name || /\s/.test(name) || /^[\d/]+$/.test(name) ? '' : name;
}

/** `tags` and `tag`, as a list or on one line. */
export function propertyTags(frontmatter: Record<string, unknown> | undefined): string[] {
  return Object.entries(frontmatter ?? {})
    .filter(([key]) => /^tags?$/i.test(key))
    .flatMap(([, v]) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,\s]+/) : []))
    .filter((t): t is string => typeof t === 'string');
}

export function buildIndex(notes: readonly NoteInput[]): TagIndex {
  const found = new Map<string, { name: string; notes: Map<string, TaggedNote> }>();
  const add = (raw: string, note: NoteInput, line: number | null) => {
    const name = clean(raw);
    if (!name) return;
    const parts = name.split('/');
    // The tag itself and each parent of it.
    for (let n = 1; n <= parts.length; n++) {
      const part = parts.slice(0, n).join('/');
      const key = part.toLowerCase();
      let tag = found.get(key);
      if (!tag) found.set(key, (tag = { name: part, notes: new Map() }));
      let entry = tag.notes.get(note.path);
      if (!entry) tag.notes.set(note.path, (entry = { path: note.path, name: note.name, mtime: note.mtime, lines: [] }));
      if (line !== null && !entry.lines.includes(line)) entry.lines.push(line);
    }
  };
  for (const note of [...notes].sort((a, b) => a.path.localeCompare(b.path))) {
    if (skipped(note.path) || !note.cache) continue;
    for (const t of note.cache.tags ?? []) add(t.tag, note, t.position.start.line);
    for (const t of propertyTags(note.cache.frontmatter)) add(t, note, null);
  }
  const index: TagIndex = new Map();
  for (const [key, { name, notes: byPath }] of found) {
    const list = [...byPath.values()].sort((a, b) => b.mtime - a.mtime || a.name.localeCompare(b.name));
    for (const note of list) note.lines.sort((a, b) => a - b);
    index.set(key, { key, name, notes: list });
  }
  return index;
}
