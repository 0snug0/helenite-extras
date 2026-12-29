// The kept texts, in a folder outside the vault. Each note has a folder of its own: note.json, and each text it names,
// compressed. A text is on disk before note.json names it, and is removed only once note.json no longer does.
// Nothing is remembered between calls. Calls must not overlap: history.ts runs them one at a time.
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import { compare, counts, sameText } from './lines';
import { KEPT, PAUSE, type By } from './rules';

const pack = promisify(gzip);
const unpack = promisify(gunzip);

/** The agent session behind a change. */
export interface Session {
  id: string;
  /** What it was called then, so it can be read once the session's note is gone. */
  name: string;
}

export interface Change {
  id: string;
  /** When it was made; for typing, when it was last added to. */
  at: number;
  by: By;
  /** The texts before and after it, by name. */
  before: string;
  after: string;
  added: number;
  removed: number;
  /** Only when it is certain. */
  session?: Session;
}

export interface Stat {
  mtime: number;
  size: number;
}

export interface NoteFile {
  version: 1;
  path: string;
  /** The note as last seen. */
  head: Stat & { text: string };
  /** Oldest first. */
  changes: Change[];
}

const FOLDER = /^[0-9a-f]{40}$/;
const TEXT = /^([0-9a-f]{64})\.gz$/;
const nameOf = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');
const folderOf = (path: string) => createHash('sha1').update(path, 'utf8').digest('hex');
const missing = (e: unknown) => (e as { code?: string } | null)?.code === 'ENOENT';

export class HistoryStore {
  constructor(readonly dir: string) {}

  private at(path: string, ...more: string[]): string {
    return join(this.dir, folderOf(path), ...more);
  }

  /** The note's record, or null when nothing is kept of it. */
  async read(path: string): Promise<NoteFile | null> {
    let raw: string;
    try {
      raw = await readFile(this.at(path, 'note.json'), 'utf8');
    } catch (e) {
      if (missing(e)) return null;
      throw e;
    }
    try {
      const note = JSON.parse(raw) as NoteFile;
      if (note.version === 1 && note.head && Array.isArray(note.changes)) return note;
    } catch { /* set aside below */ }
    // Never written over: its texts may still be wanted.
    await rename(this.at(path), `${this.at(path)}.unreadable-${Date.now()}`);
    return null;
  }

  /** A kept text, checked against its name. */
  async text(path: string, name: string): Promise<string> {
    const text = (await unpack(await readFile(this.at(path, `${name}.gz`)))).toString('utf8');
    if (nameOf(text) !== name) throw new Error('A kept text is damaged.');
    return text;
  }

  private async writeWhole(file: string, data: string | Buffer): Promise<void> {
    const temp = `${file}.${randomUUID()}.tmp`;
    await writeFile(temp, data, { mode: 0o600 });
    await rename(temp, file);
  }

  private async keepText(path: string, text: string): Promise<string> {
    const name = nameOf(text);
    const file = this.at(path, `${name}.gz`);
    if (!(await stat(file).then(() => true, () => false))) await this.writeWhole(file, await pack(Buffer.from(text, 'utf8')));
    return name;
  }

  private async write(note: NoteFile, now: number): Promise<void> {
    note.changes = note.changes.filter((c) => c.at >= now - KEPT);
    await this.writeWhole(this.at(note.path, 'note.json'), JSON.stringify(note));
    const named = new Set([note.head.text, ...note.changes.flatMap((c) => [c.before, c.after])]);
    for (const file of await readdir(this.at(note.path))) {
      const name = TEXT.exec(file)?.[1];
      if (name && !named.has(name)) await rm(this.at(note.path, file), { force: true });
    }
  }

  /** Records that the note now reads `text`. The first time, it is only kept. Returns whether the list of changes is another. */
  async record(path: string, text: string, by: By, o: { now: number; stat?: Stat; at?: number }): Promise<boolean> {
    const note = await this.read(path);
    const seen = o.stat ?? { mtime: 0, size: -1 };
    if (!note) {
      await mkdir(this.at(path), { recursive: true, mode: 0o700 });
      await this.write({ version: 1, path, head: { mtime: seen.mtime, size: seen.size, text: await this.keepText(path, text) }, changes: [] }, o.now);
      return false;
    }
    const from = note.head.text;
    if (from === nameOf(text)) {
      if (o.stat && (note.head.mtime !== seen.mtime || note.head.size !== seen.size)) await this.write({ ...note, head: { mtime: seen.mtime, size: seen.size, text: from } }, o.now);
      return false;
    }
    const name = await this.keepText(path, text);
    const changed = await this.add(note, from, name, text, by, Math.min(o.at ?? o.now, o.now));
    note.head = { mtime: seen.mtime, size: seen.size, text: name };
    await this.write(note, o.now);
    return changed;
  }

  /** Keeps which session made a change. False when the change is no longer kept. */
  async name(path: string, id: string, session: Session, now: number): Promise<boolean> {
    const note = await this.read(path);
    const change = note?.changes.find((c) => c.id === id);
    if (!note || !change) return false;
    change.session = session;
    await this.write(note, now);
    return true;
  }

  private async add(note: NoteFile, from: string, name: string, text: string, by: By, time: number): Promise<boolean> {
    const last = note.changes.at(-1);
    const at = Math.max(time, last?.at ?? 0);
    const joins = by === 'you' && last?.by === 'you' && last.after === from && at - last.at <= PAUSE;
    const before = joins ? last.before : from;
    let old: string;
    try {
      old = await this.text(note.path, before);
    } catch (e) {
      console.error(`[note-history] the text before this change to ${note.path} could not be read`, e);
      return false;
    }
    if (joins) note.changes.pop();
    // Typed and taken back again, or only other line ends: nothing to see.
    if (sameText(old, text)) return joins;
    note.changes.push({ id: joins ? last.id : randomUUID(), at, by, before, after: name, ...counts(compare(old, text)) });
    return true;
  }

  /** True when the note is as it was last seen, so it need not be read. Drops what is too old. */
  async current(path: string, seen: Stat, now: number): Promise<boolean> {
    const note = await this.read(path);
    if (!note) return false;
    if (note.changes.some((c) => c.at < now - KEPT)) await this.write(note, now);
    return note.head.mtime === seen.mtime && note.head.size === seen.size;
  }

  /** The history goes with the note. What was kept of a note that was at `to` before is replaced. */
  async move(from: string, to: string, now: number): Promise<void> {
    const note = await this.read(from);
    if (!note || from === to) return;
    await rm(this.at(to), { recursive: true, force: true });
    await rename(this.at(from), this.at(to));
    await this.write({ ...note, path: to }, now);
  }

  /** Removes what was kept of notes that are gone, once nothing has been added to it for 30 days. */
  async dropGone(paths: Iterable<string>, now: number): Promise<void> {
    const here = new Set([...paths].map(folderOf));
    const names = await readdir(this.dir).catch((e: unknown) => {
      if (missing(e)) return [];
      throw e;
    });
    for (const name of names) {
      if (!FOLDER.test(name) || here.has(name)) continue;
      const s = await stat(join(this.dir, name, 'note.json')).catch(() => null);
      if (s && s.mtimeMs < now - KEPT) await rm(join(this.dir, name), { recursive: true, force: true });
    }
  }
}
