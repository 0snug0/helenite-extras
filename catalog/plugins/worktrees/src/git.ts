// The little of git that the list of worktrees reads.
import { statSync } from 'fs';
import { join } from 'path';
import type { Run } from './run';

export interface Worktree {
  path: string;
  head: string;
  branch?: string;
  /** The lock's reason, '' without one; absent when unlocked. */
  locked?: string;
  /** Git no longer finds its folder. */
  gone?: boolean;
}

export type Listed = { list: Worktree[] } | { noGit: true } | { error: string };

/** The worktrees of the repository `dir` is in, the main one first. */
export async function listWorktrees(run: Run, dir: string): Promise<Listed> {
  const r = await run('git', ['worktree', 'list', '--porcelain', '-z'], dir);
  if (r.code !== 0) {
    if (/not a git repository/i.test(r.stderr)) return { noGit: true };
    return { error: /ENOENT/.test(r.stderr) ? '"git" was not found. Install git.' : r.stderr.trim() || 'git failed.' };
  }
  const out: Worktree[] = [];
  for (const field of r.stdout.split('\0')) {
    const at = field.indexOf(' ');
    const [key, value] = at < 0 ? [field, ''] : [field.slice(0, at), field.slice(at + 1)];
    if (key === 'worktree') out.push({ path: value, head: '' });
    const w = out[out.length - 1];
    if (!w) continue;
    if (key === 'HEAD') w.head = value;
    if (key === 'branch') w.branch = value.replace(/^refs\/heads\//, '');
    if (key === 'locked') w.locked = value;
    if (key === 'prunable') w.gone = true;
  }
  return { list: out };
}

/** The commit `ref` names, or null. */
export async function commitOf(run: Run, dir: string, ref: string): Promise<string | null> {
  const r = await run('git', ['rev-parse', '-q', '--verify', `${ref}^{commit}`], dir);
  return r.code === 0 ? r.stdout.trim() : null;
}

/** Whether `commit` is `of` or one of its ancestors; false too when git cannot say. */
export async function isAncestor(run: Run, dir: string, commit: string, of: string): Promise<boolean> {
  return (await run('git', ['merge-base', '--is-ancestor', commit, of], dir)).code === 0;
}

/** The folder git keeps for the checkout at `dir`: its HEAD, index and, for a worktree, its submodules' repositories. */
export async function gitDir(run: Run, dir: string): Promise<string | null> {
  const r = await run('git', ['rev-parse', '--absolute-git-dir'], dir);
  return r.code === 0 ? r.stdout.replace(/\n$/, '') : null;
}

/** When it was last committed in or switched: git writes its log then. */
export async function lastActive(run: Run, path: string): Promise<number | null> {
  const dir = await gitDir(run, path);
  for (const file of dir ? ['logs/HEAD', 'HEAD'] : []) {
    try {
      return statSync(join(dir!, file)).mtimeMs;
    } catch {
      // The next one.
    }
  }
  return null;
}
