// Finds the session behind a change, from the end of the transcripts that were just written. Nothing else is read.
import { open, realpath, stat } from 'node:fs/promises';
import { basename } from 'node:path';
import { sessionAt, type Call } from './match';
import type { Session } from './store';
import { callsIn } from './transcript';

/** A session's note. */
export interface SessionNote extends Session {
  transcript: string;
}

/** Claude Code's `projects` folders: the usual one, and one for each other account's folder. */
export function projectFolders(accountDirs: string[] = []): string[] {
  const env = process.env;
  const dirs = [env.CLAUDE_CONFIG_DIR, env.HOME && `${env.HOME}/.claude`, ...accountDirs];
  return [...new Set(dirs.filter((d): d is string => !!d))].map((d) => `${d.replace(/\/+$/, '')}/projects`);
}

/** A ticket's session is called by the ticket's id and title. */
export function sessionName(title: string, origin?: string): string {
  if (!origin || !/^[A-Z][A-Z0-9]*-\d+$/.test(origin)) return title;
  return `${origin} ${title.startsWith(origin) ? title.slice(origin.length).replace(/^[\s:-]+/, '') : title}`.trim();
}

/** A command can run this long with nothing written to the transcript. */
const RUNS = 10 * 60_000;
/** A change found later than this is not looked up: it was made while Helenite was closed or busy. */
const LATE = 30_000;
const END = 2 * 1024 * 1024;
/** The transcript can be written a moment after the note. */
const WAITS = [700, 2500];

async function readEnd(path: string): Promise<string> {
  const file = await open(path, 'r');
  try {
    const { size } = await file.stat();
    const length = Math.min(size, END);
    const { buffer, bytesRead } = await file.read(Buffer.alloc(length), 0, length, size - length);
    return buffer.toString('utf8', 0, bytesRead);
  } finally {
    await file.close();
  }
}

export class Sessions {
  /** The last reading. Many notes changed at once share it. */
  private last: { at: number; calls: Promise<Call[]> } | null = null;

  constructor(private notes: () => SessionNote[], private folders: () => string[], private waits = WAITS) {}

  /**
   * The session that wrote the note at these times, or null when that is not certain. `times` may grow while this
   * waits: a second write that Helenite could not tell from the first must be the same session's too.
   */
  async who(note: string, times: readonly number[]): Promise<Session | null> {
    if (Date.now() - Math.min(...times) > LATE) return null;
    const paths = [...new Set([note, await realpath(note).catch(() => note)])];
    let notes: SessionNote[] = [];
    for (const wait of this.waits) {
      const asked = Date.now();
      await new Promise((done) => setTimeout(done, wait));
      notes = this.notes();
      const calls = await this.calls(notes, asked + wait / 2);
      const ids = new Set(times.map((t) => sessionAt(paths, t, calls)));
      const id = ids.size === 1 ? [...ids][0] : null;
      const session = id && notes.find((n) => n.id === id);
      if (session) return { id: session.id, name: session.name };
    }
    return null;
  }

  private calls(notes: SessionNote[], after: number): Promise<Call[]> {
    if (!this.last || this.last.at < after) this.last = { at: Date.now(), calls: this.read(notes) };
    return this.last.calls;
  }

  private async read(notes: SessionNote[]): Promise<Call[]> {
    const since = Date.now() - RUNS;
    const folders = await Promise.all(this.folders().map((f) => realpath(f).catch(() => null)));
    const files = new Map<string, string>();
    await Promise.all(
      notes.map(async ({ id, transcript }) => {
        if (!transcript.endsWith('.jsonl') || !((await stat(transcript).catch(() => null))?.mtimeMs! >= since)) return;
        // The note is text anyone can edit, so the real place of the file decides, past any link or "..".
        const real = await realpath(transcript).catch(() => '');
        if (!real.endsWith('.jsonl') || !folders.some((f) => f && real.startsWith(`${f}/`))) return;
        // Two notes of one transcript are one session: the one it is named after.
        if (!files.has(real) || basename(real, '.jsonl') === id) files.set(real, id);
      }),
    );
    const calls: Call[] = [];
    for (const [file, id] of files) calls.push(...callsIn(await readEnd(file).catch(() => ''), id));
    return calls;
  }
}
