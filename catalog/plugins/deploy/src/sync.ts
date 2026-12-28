// Notes go both ways between the project and the online copy, and neither side's text may be lost.
//
// For each note a mark says which online text the project already has (in the note itself, or saved beside it) and which
// text the project had then. Only what is marked is ever replaced online, and each write online names the version it
// replaces, so an edit that lands in between makes it fail instead of vanish. A mark is saved after the text it is about.
import { hash, type Notes } from './local';

export interface Mark {
  /** Hash of the online text that is safe in the project. */
  online: string;
  /** Hash of the project's text at that moment; null when it had no such note. */
  local: string | null;
}
export type Marks = Record<string, Mark>;

export interface OnlineNote {
  path: string;
  text: string;
  readable: boolean;
  /** Changes with every write. */
  version: string;
  by?: string;
}

/** The online copy moved since it was listed. */
export class Moved extends Error {}

export interface OnlineNotes {
  list(): Promise<OnlineNote[]>;
  /** `version`: the one it replaces, null for a new note. Throws `Moved` when that is not what is there. */
  put(note: { path: string; text: string; readable: boolean }, version: string | null): Promise<void>;
  /** Several at once, all of them or none, where one at a time would be slow. */
  putAll?(notes: Put[]): Promise<void>;
  remove(path: string, version: string): Promise<void>;
}

export interface Put {
  note: { path: string; text: string; readable: boolean };
  version: string | null;
}
/** What goes in one `putAll`. */
const AT_ONCE = { notes: 100, characters: 400_000 };

export interface SyncDeps {
  local: Notes;
  online: OnlineNotes;
  marks: Marks;
  /** Saves the marks. */
  save(): Promise<void>;
  /** For the name of a note saved beside another. */
  today(): string;
}

export interface Brought {
  /** Notes changed or added in the project. */
  written: string[];
  /** Online texts saved beside a note that also changed in the project. */
  beside: { path: string; saved: string }[];
  /** Notes that could not be brought back, and why. They stay online. */
  failed: { path: string; why: string }[];
}

/** Saves a text next to a note, once: the same text already saved there is found again. */
function saveBeside(d: SyncDeps, path: string, text: string): string {
  const stem = path.replace(/\.md$/, '');
  for (let n = 1; n < 1000; n++) {
    const name = `${stem} (online, ${d.today()}${n > 1 ? `, ${n}` : ''}).md`;
    const there = d.local.read(name);
    if (there === text) return name;
    if (there !== null) continue;
    d.local.write(name, text, null);
    return name;
  }
  throw new Error(`There are too many copies beside ${path}.`);
}

/**
 * Brings what changed online into the project. `mayWrite` is what people online were allowed to write when it was put
 * online. A note that fails does not stop the others.
 */
export async function bringBack(d: SyncDeps, mayWrite: (path: string) => boolean, listed?: OnlineNote[]): Promise<Brought> {
  const out: Brought = { written: [], beside: [], failed: [] };
  for (const r of listed ?? (await d.online.list())) {
    const online = hash(r.text);
    const mark = d.marks[r.path];
    if (mark?.online === online) continue;
    try {
      const here = d.local.read(r.path);
      const local = here === null ? null : hash(here);
      if (local !== online) {
        if (!mayWrite(r.path)) throw new Error('People online may not write here.');
        // Unchanged here since the mark; or new online, with nothing here.
        if (mark ? local === mark.local && local !== null : local === null) {
          d.local.write(r.path, r.text, here);
          out.written.push(r.path);
          d.marks[r.path] = { online, local: online };
        } else {
          out.beside.push({ path: r.path, saved: saveBeside(d, r.path, r.text) });
          // The project's own change is still to be sent: its mark stays what it was.
          d.marks[r.path] = { online, local: mark ? mark.local : null };
        }
      } else d.marks[r.path] = { online, local };
    } catch (e) {
      out.failed.push({ path: r.path, why: (e as Error).message });
      continue;
    }
    await d.save();
  }
  return out;
}

export interface Sending {
  paths: string[];
  readable(path: string): boolean;
}

/** The project's text for each path is what will be online. Throws `Moved` when something online is not marked. */
export async function send(d: SyncDeps, s: Sending, listed?: OnlineNote[]): Promise<number> {
  const all = listed ?? (await d.online.list());
  const there = new Map(all.map((r) => [r.path, r]));
  if (!s.paths.length && all.length) throw new Error('The project has none of the notes this app has online. Nothing was changed there.');
  let sent = 0;
  let waiting: Put[] = [];
  const flush = async () => {
    if (!waiting.length) return;
    if (d.online.putAll) await d.online.putAll(waiting);
    else for (const { note, version } of waiting) await d.online.put(note, version);
    for (const { note } of waiting) {
      const local = hash(note.text);
      d.marks[note.path] = { online: local, local };
    }
    sent += waiting.length;
    waiting = [];
    await d.save();
  };
  const size = () => waiting.reduce((n, p) => n + p.note.text.length, 0);
  for (const path of s.paths) {
    const text = d.local.read(path);
    if (text === null) continue;
    const now = there.get(path);
    const local = hash(text);
    const readable = s.readable(path);
    if (now && d.marks[path]?.online !== hash(now.text)) throw new Moved(`${path} changed online.`);
    if (!now || now.text !== text || now.readable !== readable) {
      if (waiting.length >= AT_ONCE.notes || size() + text.length > AT_ONCE.characters) await flush();
      waiting.push({ note: { path, text, readable }, version: now?.version ?? null });
      if (!d.online.putAll) await flush();
      continue;
    }
    d.marks[path] = { online: local, local };
    await d.save();
  }
  await flush();
  const keep = new Set(s.paths);
  for (const r of all) {
    if (keep.has(r.path)) continue;
    if (d.marks[r.path]?.online !== hash(r.text)) throw new Moved(`${r.path} changed online.`);
    await d.online.remove(r.path, r.version);
    delete d.marks[r.path];
    await d.save();
    sent++;
  }
  return sent;
}

/** Brings back, then sends; again when someone online writes in between. */
export async function update(d: SyncDeps, mayWrite: (path: string) => boolean, sending: () => Sending): Promise<Brought> {
  const all: Brought = { written: [], beside: [], failed: [] };
  for (let turn = 0; ; turn++) {
    const got = await bringBack(d, mayWrite);
    all.written.push(...got.written);
    all.beside.push(...got.beside);
    if (got.failed.length) {
      const f = got.failed[0]!;
      throw new Error(`${f.path} changed online and could not be brought back: ${f.why} Nothing online was changed.`);
    }
    try {
      await send(d, sending());
      return all;
    } catch (e) {
      if (!(e instanceof Moved) || turn >= 4) throw e;
    }
  }
}
