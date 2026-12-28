// Comments on lines that are not sent yet: where each belongs, the message they become, and keeping them. Pure but for
// what the store is given to load and save with.
import type { Line } from './lines';

/** The line a comment is on, as it was when the comment was started. */
export interface Anchor {
  /** The file's key in the list of changes. */
  key: string;
  path: string;
  /** A removed line has its number in the file as it was. */
  removed: boolean;
  n: number;
  /** The line itself. A line whose number now holds other text is not this line. */
  line: string;
}
export interface Comment extends Anchor {
  id: string;
  text: string;
}
/** A box that was opened: for a new comment, or for one that is being edited. It keeps its text while it is closed. */
export interface Draft extends Anchor {
  edits?: string;
  text: string;
  open: boolean;
}

export const anchorAt = (file: { key: string; path: string }, line: Exclude<Line, { kind: 'gap' }>): Anchor => ({ key: file.key, path: file.path, removed: line.kind === 'removed', n: line.n, line: line.text });
export const sameLine = (a: Anchor, b: Anchor): boolean => a.key === b.key && a.removed === b.removed && a.n === b.n && a.line === b.line;

/** Finds the line an anchor is on in `lines`, by its number and its text both; -1 when it is not there any more. */
export function finder(lines: readonly Line[]): (a: Anchor) => number {
  const at = new Map<string, number>();
  lines.forEach((l, i) => void (l.kind !== 'gap' && at.set(`${l.kind === 'removed' ? '-' : '+'}${l.n}`, i)));
  return (a) => {
    const i = at.get(`${a.removed ? '-' : '+'}${a.n}`) ?? -1;
    const line = lines[i];
    return line && line.kind !== 'gap' && line.text === a.line ? i : -1;
  };
}

export const where = (a: Anchor): string => `${a.removed ? 'removed line' : 'line'} ${a.n}`;

/** A longer line is cut where it is quoted: the start of it is enough to know it by. */
const QUOTE = 300;
/** Text as code in markdown, whatever backticks it holds. */
function code(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((t) => t.length));
  const fence = '`'.repeat(longest + 1);
  const pad = longest ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}

/** The one message for all of `comments`: by file, then by line. */
export function message(comments: readonly Comment[]): string {
  const sorted = [...comments].sort((a, b) => (a.path === b.path ? a.n - b.n : a.path < b.path ? -1 : 1));
  const parts = sorted.map((c) => {
    const line = c.line.trim();
    const quoted = !line ? '(an empty line)' : code(line.length > QUOTE ? `${line.slice(0, QUOTE)}…` : line);
    return `${code(c.path)}, ${where(c)}:\n> ${quoted}\n\n${c.text.trim()}`;
  });
  const what = comments.length === 1 ? 'A comment' : `${comments.length} comments`;
  return [`${what} on the changes. A line may have moved since: go by the quoted line, not only by its number.`, ...parts].join('\n\n');
}

const isComment = (c: any): c is Comment =>
  !!c && ['id', 'key', 'path', 'line', 'text'].every((k) => typeof c[k] === 'string') && typeof c.n === 'number' && typeof c.removed === 'boolean';

export interface Disk {
  load(): Promise<unknown>;
  save(data: unknown): Promise<void>;
}

/** The comments that are not sent yet, by the folder of the worktree they are on. */
export class CommentStore {
  private all = new Map<string, readonly Comment[]>();
  private writing: Promise<unknown> = Promise.resolve();

  constructor(private disk: Disk, private changed: (path: string) => void, private failed: (e: unknown) => void) {}

  async load(): Promise<void> {
    for (const [path, list] of Object.entries(await this.saved())) {
      const good = Array.isArray(list) ? list.filter(isComment) : [];
      if (good.length) this.all.set(path, good);
    }
  }

  of(path: string): readonly Comment[] {
    return this.all.get(path) ?? [];
  }

  /** Adds a comment, or changes the one with its id. */
  put(path: string, comment: Comment): void {
    const list = this.of(path);
    this.set(path, list.some((c) => c.id === comment.id) ? list.map((c) => (c.id === comment.id ? comment : c)) : [...list, comment]);
  }

  /** Takes these comments away, but not one whose text was changed since. */
  remove(path: string, gone: readonly Comment[]): void {
    this.set(path, this.of(path).filter((c) => !gone.some((g) => g.id === c.id && g.text === c.text)));
  }

  private set(path: string, list: readonly Comment[]): void {
    if (list.length) this.all.set(path, list);
    else this.all.delete(path);
    this.changed(path);
    // The file is one for every open project, so only this worktree's part of what it holds now is replaced.
    this.writing = this.writing.then(async () => {
      const comments = await this.saved();
      const now = this.of(path);
      if (now.length) comments[path] = now;
      else delete comments[path];
      await this.disk.save({ comments });
    }).catch(this.failed);
  }

  private async saved(): Promise<Record<string, unknown>> {
    const comments = ((await this.disk.load()) as any)?.comments;
    return comments && typeof comments === 'object' && !Array.isArray(comments) ? { ...comments } : {};
  }

  /** Resolves when everything so far is on disk. */
  settled(): Promise<unknown> {
    return this.writing;
  }
}
