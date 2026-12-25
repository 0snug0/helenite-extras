// Which files and folders the list shows for what is typed, and in which order.

export interface Entry {
  /** From the vault's folder; a folder's ends in "/". */
  path: string;
  /** Its last part; a folder's ends in "/". */
  name: string;
  /** The folder it is in: empty at the top. */
  folder: string;
  /** What is matched: small letters, in one Unicode form (macOS can hand out names in the other). */
  nameKey: string;
  pathKey: string;
  /** Its place among the files opened last; Infinity when it is not one of them. */
  recent: number;
}

export const MOST = 20;

const key = (s: string): string => s.normalize('NFC').toLowerCase();

export function entries(files: readonly string[], folders: readonly string[], recent: readonly string[]): Entry[] {
  const opened = new Map(recent.map((path, i) => [path, i]));
  const entry = (path: string, end: string): Entry => {
    const cut = path.lastIndexOf('/');
    const name = path.slice(cut + 1) + end;
    return { path: path + end, name, folder: cut < 0 ? '' : path.slice(0, cut), nameKey: key(name), pathKey: key(path + end), recent: opened.get(path) ?? Infinity };
  };
  return [...files.map((f) => entry(f, '')), ...folders.map((f) => entry(f, '/'))];
}

/** 0: the name starts with it. 1: the name contains it. 2: only the path does. -1: no match. */
function tier(e: Entry, q: string): number {
  const at = e.nameKey.indexOf(q);
  if (at >= 0) return at ? 1 : 0;
  return e.pathKey.includes(q) ? 2 : -1;
}

const order = (a: Entry, b: Entry): number =>
  // Infinity - Infinity is NaN, so the two are compared first.
  (a.recent === b.recent ? 0 : a.recent - b.recent) || a.path.length - b.path.length || (a.path < b.path ? -1 : 1);

/** With nothing typed, the files opened last; else the matches: by name first, recent files first within each kind. */
export function rank(all: readonly Entry[], query: string): Entry[] {
  const q = key(query);
  const tiers: Entry[][] = [[], [], []];
  for (const e of all) {
    const t = q ? tier(e, q) : e.recent < Infinity ? 0 : -1;
    if (t >= 0) tiers[t]!.push(e);
  }
  const out: Entry[] = [];
  for (const t of tiers) {
    if (out.length >= MOST) break;
    out.push(...t.sort(order));
  }
  return out.slice(0, MOST);
}
