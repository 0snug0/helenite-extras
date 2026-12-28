// What changed in one copy of the project, read with git. Nothing here writes: only commands that read are run.
import { constants } from 'fs';
import { lstat, open, readFile, readlink } from 'fs/promises';
import { devNull } from 'os';
import { join } from 'path';
import { commitOf } from '../../worktrees/src/git';
import type { Ran, Run } from '../../worktrees/src/run';
import { pool, type Copy } from './copies';
import { parseDiff, split, whole, type Line } from './lines';

export type Kind = 'new' | 'changed' | 'deleted' | 'renamed';

export interface FileChange {
  /** Tells the rows apart: the path, but for a file git forgot that is still there, which has two rows. */
  key: string;
  path: string;
  /** Where a renamed file was. */
  from?: string;
  kind: Kind;
  added: number;
  removed: number;
  /** Why its lines cannot be shown. */
  closed?: 'Not text' | 'Another repository';
  /** Not in git yet. */
  untracked?: boolean;
}

export interface Changes {
  /** The commit, or the empty tree, the files are compared with. */
  base: string;
  files: FileChange[];
  added: number;
  removed: number;
  /** Commits since the copy left the main branch; null when it is compared with its own last commit. */
  commits: number | null;
}

/** As the session's details find it (`context-git.ts` in the helenite repository). */
const MAIN = ['origin/main', 'main', 'origin/master', 'master'];
/** A file with more bytes than this is not opened. */
const LARGEST = 20 * 1024 * 1024;
export const TOO_LARGE = 'This file is too large to show.';
// The user's own settings must not change what comes out.
const DIFF = ['diff', '--no-ext-diff', '--no-textconv', '--no-color', '-M'];
const REPOSITORY = '160000';

function said(r: Ran): string {
  if (r.code === 0) return r.stdout;
  throw new Error(/maxBuffer/.test(r.stderr) ? TOO_LARGE : r.stderr.trim() || 'git failed.');
}

/** What the copy is compared with. */
async function baseOf(run: Run, copy: Copy): Promise<{ base: string; commits: number | null }> {
  const { path } = copy;
  const head = await commitOf(run, path, 'HEAD');
  // No commit yet: every file is new. Without -w this only computes the empty tree's name.
  if (!head) return { base: said(await run('git', ['hash-object', '-t', 'tree', devNull], path)).trim(), commits: null };
  if (!copy.project) {
    for (const name of MAIN) {
      if (!(await commitOf(run, path, name))) continue;
      const left = await run('git', ['merge-base', name, 'HEAD'], path);
      if (left.code !== 0) break;
      const base = left.stdout.trim();
      return { base, commits: Number(said(await run('git', ['rev-list', '--count', `${base}..HEAD`], path)).trim()) || 0 };
    }
  }
  return { base: head, commits: null };
}

/** Reads `git diff --raw --numstat -z`: first a list of what happened to each file, then its counts. */
export function parseList(out: string): FileChange[] {
  const files = new Map<string, FileChange>();
  const fields = out.split('\0');
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i]!;
    const raw = /^:(\d+) (\d+) \S+ \S+ ([A-Z])\d*$/.exec(field);
    if (raw) {
      const [, was, is, letter] = raw;
      const from = letter === 'R' ? fields[++i] : undefined;
      const path = fields[++i]!;
      // A file in an unfinished merge is listed twice, and the other entry says more.
      if (letter === 'U' && files.has(path)) continue;
      const kind: Kind = letter === 'A' ? 'new' : letter === 'D' ? 'deleted' : letter === 'R' ? 'renamed' : 'changed';
      files.set(path, { key: path, path, kind, added: 0, removed: 0, ...(from ? { from } : {}), ...(was === REPOSITORY || is === REPOSITORY ? { closed: 'Another repository' as const } : {}) });
      continue;
    }
    const counts = /^(\d+|-)\t(\d+|-)\t([\s\S]*)$/.exec(field);
    if (!counts) continue;
    // A renamed file leaves the path empty; its old and new ones follow.
    if (!counts[3]) i += 2;
    const file = files.get(counts[3] || fields[i]!);
    if (!file) continue;
    if (counts[1] === '-') file.closed ??= 'Not text';
    else {
      file.added = Math.max(file.added, Number(counts[1]));
      file.removed = Math.max(file.removed, Number(counts[2]));
    }
  }
  return [...files.values()];
}

/** As git tells a binary file: a NUL near its start. */
const isBinary = (b: Buffer) => b.subarray(0, 8000).includes(0);

/** How many lines a file has, or null when it is not text. It is read in parts, as it can be of any size. */
async function countLines(path: string): Promise<number | null> {
  const info = await lstat(path);
  if (info.isSymbolicLink()) return 1;
  if (!info.isFile()) return null;
  const file = await open(path, constants.O_RDONLY);
  try {
    const part = Buffer.allocUnsafe(Math.min(info.size + 1, 256 * 1024));
    let lines = 0;
    let last = 10;
    for (let first = true; ; first = false) {
      const { bytesRead } = await file.read(part, 0, part.length, null);
      if (!bytesRead) return last === 10 ? lines : lines + 1;
      const read = part.subarray(0, bytesRead);
      if (first && isBinary(read)) return null;
      for (let at = read.indexOf(10); at >= 0; at = read.indexOf(10, at + 1)) lines++;
      last = read[bytesRead - 1]!;
    }
  } finally {
    await file.close();
  }
}

/** The new files git does not track and does not ignore. */
async function untracked(run: Run, copy: Copy, others: ReadonlySet<string>): Promise<FileChange[]> {
  const out = said(await run('git', ['ls-files', '--others', '--exclude-standard', '-z'], copy.path));
  const paths = out.split('\0').filter(Boolean);
  const files = await pool(paths, 16, async (path): Promise<FileChange | null> => {
    const file: FileChange = { key: path, path, kind: 'new', added: 0, removed: 0, untracked: true };
    // Git lists a repository inside this one as a folder, also a worktree of this one.
    if (path.endsWith('/')) return others.has(join(copy.path, path).replace(/[\\/]$/, '')) ? null : { ...file, path: path.slice(0, -1), closed: 'Another repository' };
    try {
      const lines = await countLines(join(copy.path, path));
      return lines === null ? { ...file, closed: 'Not text' } : { ...file, added: lines };
    } catch (e) {
      // Gone since git listed it.
      return (e as NodeJS.ErrnoException).code === 'ENOENT' ? null : file;
    }
  });
  return files.filter((f) => f !== null);
}

/** The files git tracks that differ between the commit `since` and `copy` as it is now, without their counts. */
export async function changedSince(run: Run, copy: Copy, since: string): Promise<FileChange[]> {
  return parseList(said(await run('git', [...DIFF, '--raw', '-z', since, '--'], copy.path)));
}

/** Every file that changed in `copy`, by path. `copies` are all copies, which are not files of one another. */
export async function readChanges(run: Run, copy: Copy, copies: readonly Copy[]): Promise<Changes> {
  const { base, commits } = await baseOf(run, copy);
  const [listed, fresh] = await Promise.all([
    run('git', [...DIFF, '--raw', '--numstat', '-z', base, '--'], copy.path).then((r) => parseList(said(r))),
    untracked(run, copy, new Set(copies.map((c) => c.path))),
  ]);
  const known = new Set(listed.map((f) => f.key));
  // One git was told to forget is deleted there and new here.
  const files = [...listed, ...fresh.map((f) => (known.has(f.key) ? { ...f, key: `${f.key}\0new` } : f))].sort((a, b) => (a.key < b.key ? -1 : 1));
  const sum = (of: 'added' | 'removed') => files.reduce((n, f) => n + f[of], 0);
  return { base, files, commits, added: sum('added'), removed: sum('removed') };
}

/** A file as it is on disk; a link is the path it leads to, as git keeps it. */
async function onDisk(path: string): Promise<Buffer> {
  const info = await lstat(path);
  if (info.isSymbolicLink()) return Buffer.from(await readlink(path));
  if (info.size > LARGEST) throw new Error(TOO_LARGE);
  return readFile(path);
}

/** The lines of one file, or null when it turns out not to be text. Rejects with words for the user. */
export async function readLines(run: Run, copy: Copy, base: string, file: FileChange): Promise<Line[] | null> {
  const before = `${base}:${file.from ?? file.path}`;
  if (file.kind === 'deleted') {
    const text = said(await run('git', ['cat-file', 'blob', before], copy.path));
    return text.slice(0, 8000).includes('\0') ? null : whole(text, 'removed');
  }
  const now = await onDisk(join(copy.path, file.path)).catch((e: NodeJS.ErrnoException) => {
    throw e.code === 'ENOENT' ? new Error('This file is no longer there.') : e;
  });
  if (isBinary(now)) return null;
  const text = now.toString('utf8');
  if (file.kind === 'new') return whole(text, 'added');
  // One blob against one file: a path alone could also match the files of a folder with that name.
  const out = said(await run('git', ['--literal-pathspecs', ...DIFF, '-U3', before, '--', file.path], copy.path));
  return parseDiff(out, split(text).length);
}
