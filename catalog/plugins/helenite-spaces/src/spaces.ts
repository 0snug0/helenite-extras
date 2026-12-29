// The spaces of one project, as they are saved. Pure: every change gives a new value.

export type Kind = 'folder' | 'base' | 'tickets';
export const KINDS: readonly Kind[] = ['folder', 'base', 'tickets'];

export interface Space {
  id: string;
  name: string;
  icon: string;
  /** One of `KINDS`, or what a newer version wrote: that space is kept and says so. */
  kind: string;
  /** The folder's or the base file's path. Empty for tickets. */
  source: string;
}

export interface Saved {
  spaces: Space[];
  /** The open folders of each folder space, by its id. */
  open: Record<string, string[]>;
  /** The pane was opened for the user once. After that it is theirs to close. */
  shown: boolean;
}

export type Draft = Omit<Space, 'id'>;

export const KIND_ICON: Record<Kind, string> = { folder: 'folder', base: 'table-2', tickets: 'list-checks' };
export const isKind = (kind: string): kind is Kind => (KINDS as readonly string[]).includes(kind);

const record = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const words = (v: unknown): string => (typeof v === 'string' ? v : '');

export function readSaved(raw: unknown): Saved {
  const data = record(raw);
  const seen = new Set<string>();
  const spaces = (Array.isArray(data.spaces) ? data.spaces : []).flatMap((item): Space[] => {
    const s = record(item);
    const id = words(s.id);
    if (!id || seen.has(id)) return [];
    seen.add(id);
    // What this version does not know stays on the space, so saving does not lose it.
    return [{ ...s, id, name: words(s.name) || 'Unnamed', icon: words(s.icon) || 'layers', kind: words(s.kind), source: words(s.source) }];
  });
  const open: Saved['open'] = {};
  for (const [id, paths] of Object.entries(record(data.open))) {
    if (seen.has(id) && Array.isArray(paths)) open[id] = paths.filter((p) => typeof p === 'string');
  }
  return { spaces, open, shown: data.shown === true };
}

export function newId(taken: readonly Space[]): string {
  for (;;) {
    const id = Math.random().toString(36).slice(2, 10);
    if (id && !taken.some((s) => s.id === id)) return id;
  }
}

export const addSpace = (saved: Saved, space: Space): Saved => ({ ...saved, spaces: [...saved.spaces, space] });

export function editSpace(saved: Saved, id: string, draft: Draft): Saved {
  const was = saved.spaces.find((s) => s.id === id);
  if (!was) return saved;
  const open = { ...saved.open };
  // Another folder has other folders in it.
  if (was.source !== draft.source || was.kind !== draft.kind) delete open[id];
  return { ...saved, open, spaces: saved.spaces.map((s) => (s.id === id ? { ...s, ...draft } : s)) };
}

/** Moves a space `by` places. At an end it stays. */
export function moveSpace(saved: Saved, id: string, by: number): Saved {
  const from = saved.spaces.findIndex((s) => s.id === id);
  const to = Math.max(0, Math.min(saved.spaces.length - 1, from + by));
  if (from < 0 || from === to) return saved;
  const spaces = [...saved.spaces];
  spaces.splice(to, 0, ...spaces.splice(from, 1));
  return { ...saved, spaces };
}

export function removeSpace(saved: Saved, id: string): Saved {
  const { [id]: _, ...open } = saved.open;
  return { ...saved, open, spaces: saved.spaces.filter((s) => s.id !== id) };
}

export function toggleFolder(saved: Saved, id: string, path: string): Saved {
  const was = saved.open[id] ?? [];
  return { ...saved, open: { ...saved.open, [id]: was.includes(path) ? was.filter((p) => p !== path) : [...was, path] } };
}

/** Follows a renamed or moved file or folder, and everything that was in it. The same value when nothing was there. */
export function followRename(saved: Saved, from: string, to: string): Saved {
  let changed = false;
  const follow = (path: string): string => {
    if (path !== from && !path.startsWith(`${from}/`)) return path;
    changed = true;
    return to + path.slice(from.length);
  };
  const spaces = saved.spaces.map((s) => (s.source ? { ...s, source: follow(s.source) } : s));
  const open = Object.fromEntries(Object.entries(saved.open).map(([id, paths]) => [id, paths.map(follow)]));
  return changed ? { ...saved, spaces, open } : saved;
}

/** The space `by` places after `id`, going round at the ends. */
export function stepFrom(spaces: readonly Space[], id: string | undefined, by: number): string | undefined {
  if (!spaces.length) return undefined;
  const at = Math.max(0, spaces.findIndex((s) => s.id === id));
  return spaces[(at + by + spaces.length) % spaces.length]!.id;
}
