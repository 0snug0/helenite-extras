// What removing a worktree would lose: files that are not committed, commits no branch has, and the repositories inside
// it, which go with it. Ported from plugins/core-work-queue/src/worktrees/changes.ts in the helenite repository, and
// stricter: a changed build output or lock file counts too, as this list knows nothing about the project it is shown for.
import { existsSync, lstatSync, readdirSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { commitOf, gitDir, isAncestor, listWorktrees } from './git';
import { real } from './paths';
import type { Run } from './run';
import type { Reason } from './sort';

const lost = (text: string, detail: string): Reason => ({ text, detail, tone: 'warning' });
export const failed = (detail: string): Reason => ({ text: 'Check failed', detail: detail.trim() || 'git could not read it', tone: 'warning' });

/** What git leaves in its folder while something is half done, which a clean status does not show. */
const UNFINISHED: [string, string][] = [
  ['rebase-merge', 'rebase'], ['rebase-apply', 'rebase'], ['MERGE_HEAD', 'merge'], ['CHERRY_PICK_HEAD', 'cherry-pick'], ['REVERT_HEAD', 'revert'], ['BISECT_LOG', 'bisect'],
];

/** The repositories met on the way: the checkouts, and the folders git keeps for them. */
interface Seen {
  checkouts: Set<string>;
  gitDirs: Set<string>;
}

/** Why the worktree at `dir` must be kept for what is in it, or null. */
export async function wouldLose(run: Run, dir: string): Promise<Reason | null> {
  const seen: Seen = { checkouts: new Set([dir]), gitDirs: new Set() };
  return (await lossIn(run, dir, '', seen)) ?? (await strayCommits(run, dir)) ?? (await repositoriesInside(run, dir, seen));
}

function uncommitted(paths: string[]): Reason {
  const n = paths.length;
  const names = paths.slice(0, 3).join(', ') + (n > 3 ? ` and ${n - 3} more` : '');
  return lost(`${n} uncommitted`, `${n === 1 ? '1 changed file is' : `${n} changed files are`} not committed: ${names}`);
}

/** Whether something is at `path`; a dangling link counts. */
function there(path: string): boolean {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
}

/** `prefix`: where a submodule sits in the worktree. */
async function lossIn(run: Run, dir: string, prefix: string, seen: Seen): Promise<Reason | null> {
  const own = await gitDir(run, dir);
  const top = await run('git', ['rev-parse', '--show-toplevel'], dir);
  // Without a working .git of its own, git goes up and answers for the repository around it.
  if (!own || top.code !== 0 || real(top.stdout.replace(/\n$/, '')) !== real(dir)) return failed(`git does not know ${prefix ? prefix.slice(0, -1) : 'this folder'} any more, as its .git file is missing or broken`);
  seen.gitDirs.add(own);
  const status = await run('git', ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=none', '--no-renames'], dir);
  const index = await run('git', ['ls-files', '-z', '-v', '--stage'], dir);
  if (status.code !== 0 || index.code !== 0) return failed(status.stderr || index.stderr);

  /** The submodules, each with the commit the index records for it. */
  const subs = new Map<string, string>();
  const changed: string[] = [];
  const hidden: string[] = [];
  for (const entry of index.stdout.split('\0').filter(Boolean)) {
    const m = /^(\S) (\d+) ([0-9a-f]+) \d\t([^]*)$/.exec(entry);
    if (!m) return failed('git listed a file in a way this version does not know');
    const [, tag, mode, commit, path] = m as unknown as [string, string, string, string, string];
    if (mode === '160000') subs.set(path, commit);
    // Told to skip a file, or to take it as unchanged, git does not say when it changed.
    else if ((tag === 'S' || tag !== tag.toUpperCase()) && there(join(dir, path))) hidden.push(prefix + path);
  }

  const touched = new Set<string>();
  for (const entry of status.stdout.split('\0').filter(Boolean)) {
    const staged = entry[0] !== ' ' && entry[0] !== '?';
    const path = entry.slice(3);
    // A submodule is looked into below; only a staged move of it is a change by itself.
    if (subs.has(path) && !staged) touched.add(path);
    else if (path.endsWith('/')) return lost('Repository inside', `Another repository or worktree is inside it, at ${prefix}${path.slice(0, -1)}`);
    else changed.push(prefix + path);
  }
  if (changed.length) return uncommitted(changed);
  if (hidden.length) return lost('Hidden changes', `git is told not to look for changes in ${hidden.slice(0, 3).join(', ')}${hidden.length > 3 ? ` and ${hidden.length - 3} more` : ''}`);
  const half = UNFINISHED.find(([file]) => existsSync(join(own, file)));
  if (half) return lost(`Unfinished ${half[1]}`, `A ${half[1]} is not finished${prefix ? ` in ${prefix.slice(0, -1)}` : ''}`);

  for (const [path, recorded] of subs) {
    const reason = await lossInSubmodule(run, dir, own, path, prefix + path, recorded, touched.has(path), seen);
    if (reason) return reason;
  }
  return null;
}

/** A submodule's repository is deleted with the worktree, so what only it has is lost. */
async function lossInSubmodule(run: Run, dir: string, own: string, path: string, name: string, recorded: string, touched: boolean, seen: Seen): Promise<Reason | null> {
  const at = join(dir, path);
  const moved = lost('Submodule changed', `The submodule ${name} changed and that is not committed`);
  if (!existsSync(join(at, '.git'))) {
    if (touched || (existsSync(at) && readdirSync(at).length)) return moved;
    return existsSync(join(own, 'modules', path)) ? lost('Submodule kept', `The submodule ${name} is not checked out, but its repository would be deleted`) : null;
  }
  seen.checkouts.add(at);
  const inner = await lossIn(run, at, `${name}/`, seen);
  if (inner) return inner;
  const unpushed = await run('git', ['rev-list', '--max-count=1', 'HEAD', '--branches', '--not', '--remotes'], at);
  if (unpushed.code !== 0) return failed(unpushed.stderr);
  if (unpushed.stdout.trim()) return lost('Not pushed', `Commits in the submodule ${name} are not pushed`);
  if (await commitOf(run, at, 'refs/stash')) return lost('Submodule stash', `The submodule ${name} has a stash`);
  const left = await leftBehind(run, at, ['--remotes']);
  if (left) return left === 'failed' ? failed(`git could not read the history of ${name}`) : lost('Not pushed', `The submodule ${name} has a commit, ${left}, that is not pushed`);
  const others = await listWorktrees(run, at);
  if (!('list' in others)) return failed(`git could not list the worktrees of ${name}`);
  if (others.list.length > 1) return lost('Submodule worktree', `The submodule ${name} has a worktree of its own`);
  // Checked out behind what is recorded is only a checkout nobody updated; anything else is a move nobody committed.
  const head = await commitOf(run, at, 'HEAD');
  return head === recorded || (head && (await isAncestor(run, at, head, recorded))) ? null : moved;
}

/** Commits of the worktree itself that would be lost: its branch stays, so only those made without one. */
async function strayCommits(run: Run, dir: string): Promise<Reason | null> {
  const head = await run('git', ['rev-list', '--max-count=1', 'HEAD', '--not', '--branches', '--remotes'], dir);
  if (head.code !== 0) return failed(head.stderr);
  if (head.stdout.trim()) return lost('No branch', 'Its last commit is on no branch, so it would be lost');
  const left = await leftBehind(run, dir, ['--branches', '--remotes']);
  if (!left) return null;
  return left === 'failed' ? failed('git could not read its history') : lost('No branch', `A commit made in it, ${left}, is on no branch, so it would be lost`);
}

/** A commit checked out without a branch and then left, that nothing in `refs` has: only this checkout's own log knows it. */
async function leftBehind(run: Run, dir: string, refs: string[]): Promise<string | null> {
  const log = await run('git', ['log', '-g', '--format=%gs', 'HEAD', '--'], dir);
  if (log.code !== 0) return 'failed';
  const from = new Set([...log.stdout.matchAll(/^checkout: moving from ([0-9a-f]{40,64}) to /gm)].map((m) => m[1]!));
  if (!from.size) return null;
  const r = await run('git', ['rev-list', '--max-count=1', '--ignore-missing', ...from, '--not', ...refs], dir);
  return r.code !== 0 ? 'failed' : r.stdout.trim().slice(0, 9) || null;
}

const isRepository = (dir: string) => existsSync(join(dir, 'HEAD')) && existsSync(join(dir, 'objects')) && existsSync(join(dir, 'refs'));

/** Repositories git does not mention: in ignored folders, and those of submodules the checked-out commit no longer has. */
async function repositoriesInside(run: Run, dir: string, seen: Seen): Promise<Reason | null> {
  const found = await find(run, dir);
  if (!found) return failed('Its folders could not all be read');
  for (const path of found) {
    const at = dirname(path);
    const name = at.slice(dir.length + 1);
    if (path.endsWith('/.git')) {
      if (seen.checkouts.has(at) || !(isRepository(path) || isGitFile(path))) continue;
    } else if (!isRepository(at)) continue;
    return lost('Repository inside', `Another repository or worktree is inside it, at ${name}`);
  }
  const own = await gitDir(run, dir);
  if (!own) return failed('');
  const modules = join(own, 'modules');
  if (!existsSync(modules)) return null;
  const kept = await find(run, modules);
  if (!kept) return failed('The repositories of its submodules could not all be read');
  const old = kept.map((p) => dirname(p)).find((p) => isRepository(p) && !seen.gitDirs.has(p));
  return old ? lost('Submodule kept', `The repository of a submodule it no longer has, ${old.slice(modules.length + 1)}, would be deleted`) : null;
}

/** Every `.git` and `HEAD` under `dir`, or null when some folder could not be read. */
async function find(run: Run, dir: string): Promise<string[] | null> {
  const r = await run('find', [dir, '-name', '.git', '-prune', '-print0', '-o', '-type', 'f', '-name', 'HEAD', '-print0'], '/', { timeout: 300_000 });
  return r.code === 0 ? r.stdout.split('\0').filter(Boolean) : null;
}

function isGitFile(path: string): boolean {
  try {
    return !lstatSync(path).isDirectory() && readFileSync(path, 'utf8').startsWith('gitdir:');
  } catch {
    return true;
  }
}
