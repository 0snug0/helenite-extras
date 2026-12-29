// The conversations behind session notes: which files may be read, and their messages, read a few files at once and kept
// in memory until a file changes. Nothing is written to disk.
import { TranscriptReader, type Message } from './transcript';

/** The part of Node's `fs/promises` this uses, so tests can count what is read. */
export interface Files {
  realpath(path: string): Promise<string>;
  stat(path: string): Promise<{ mtimeMs: number; size: number }>;
  open(path: string, flags: string): Promise<{
    read(into: Uint8Array, offset: number, length: number, position: null): Promise<{ bytesRead: number }>;
    close(): Promise<void>;
  }>;
}

/** Files read at once. Few: they share the window's threads with everything else it reads. */
const AT_ONCE = 4;
/** Bytes looked at in one go. The window gets a turn after each. */
const PIECE = 512 * 1024;

/** Node's files, or null where a plugin has no access to them (a phone). */
export function nodeFiles(): Files | null {
  try {
    return (globalThis as any).require?.('fs/promises') ?? null;
  } catch {
    return null;
  }
}

/** Claude Code's `projects` folders: the usual one, and one for each other account's folder. */
export function projectFolders(accountDirs: string[] = []): string[] {
  const env = globalThis.process?.env ?? {};
  const dirs = [env.CLAUDE_CONFIG_DIR, env.HOME && `${env.HOME}/.claude`, ...accountDirs];
  return [...new Set(dirs.filter((d): d is string => !!d))].map((d) => `${d.replace(/\/+$/, '')}/projects`);
}

/** The folders of the other Claude Code accounts, from Helenite's Terminal plugin. Not a documented API, so what is needed is checked. */
export function accountDirs(app: unknown): string[] {
  const accounts: unknown = (app as any).plugins?.getPlugin?.('core-terminal')?.launcher?.accounts;
  return Array.isArray(accounts) ? accounts.map((a) => a?.dir).filter((d): d is string => typeof d === 'string' && d.startsWith('/')) : [];
}

export class Conversations {
  private kept = new Map<string, { version: string; messages: Message[] }>();
  private running = 0;
  private waiting: (() => void)[] = [];

  constructor(private files: Files | null, private folders: () => string[]) {}

  /**
   * What was said in the session kept at `path`. Empty for a file that is missing, unreadable or not Claude Code's.
   * Once `enough` says so of the messages so far, the rest of the file is left unread.
   */
  async read(path: unknown, signal: AbortSignal, enough?: (messages: Message[]) => boolean): Promise<Message[]> {
    if (!this.files || typeof path !== 'string' || !path.endsWith('.jsonl')) return [];
    if (this.running >= AT_ONCE) await new Promise<void>((go) => this.waiting.push(go));
    else this.running++;
    try {
      return signal.aborted ? [] : await this.load(this.files, path, signal, enough);
    } catch {
      return [];
    } finally {
      // The place goes to the next in line, or is given up.
      const next = this.waiting.shift();
      if (next) next();
      else this.running--;
    }
  }

  private async load(files: Files, path: string, signal: AbortSignal, enough?: (messages: Message[]) => boolean): Promise<Message[]> {
    // The note is text anyone can edit, so the real place of the file decides, past any link or "..".
    const real = await files.realpath(path);
    const folders = await Promise.all(this.folders().map((f) => files.realpath(f).catch(() => null)));
    if (!real.endsWith('.jsonl') || !folders.some((f) => f && real.startsWith(`${f}/`))) return [];
    const { mtimeMs, size } = await files.stat(real);
    const version = `${mtimeMs} ${size}`;
    const kept = this.kept.get(real);
    if (kept?.version === version) return kept.messages;
    const reader = new TranscriptReader();
    const file = await files.open(real, 'r');
    try {
      const piece = Buffer.allocUnsafeSlow(PIECE);
      for (;;) {
        const { bytesRead } = await file.read(piece, 0, PIECE, null);
        if (signal.aborted) return [];
        if (!bytesRead) break;
        reader.push(piece.subarray(0, bytesRead));
        if (enough?.(reader.messages)) return reader.messages; // not kept: it is only a part
      }
    } finally {
      await file.close();
    }
    const messages = reader.end();
    this.kept.set(real, { version, messages });
    return messages;
  }
}
