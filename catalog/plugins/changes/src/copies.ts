// The copies of the project whose changes can be shown: its worktrees and the project itself.
import { existsSync } from 'fs';
import { basename } from 'path';
import { lastActive, listWorktrees } from '../../worktrees/src/git';
import type { Run } from '../../worktrees/src/run';
import { ticketsOf, type Tickets } from '../../worktrees/src/sort';

export interface Copy {
  path: string;
  /** The folder's name. */
  name: string;
  /** The project itself, not a worktree of it. */
  project: boolean;
}
export type Copies = { list: Copy[] } | { noGit: true } | { error: string };

/** Runs `job` on each of `items`, `width` at once, and gives the results in the items' order. */
export async function pool<T, R>(items: readonly T[], width: number, job: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < items.length; i = next++) out[i] = await job(items[i]!);
  };
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, worker));
  return out;
}

/** Every copy of the repository `root` is in: the worktrees, newest work first, then the project. */
export async function listCopies(run: Run, root: string): Promise<Copies> {
  const listed = await listWorktrees(run, root);
  if (!('list' in listed)) return listed;
  const [main, ...rest] = listed.list;
  const there = rest.filter((w) => !w.gone && existsSync(w.path));
  const dated = await pool(there, 8, async (w) => ({ w, at: (await lastActive(run, w.path)) ?? 0 }));
  dated.sort((a, b) => b.at - a.at || a.w.path.localeCompare(b.w.path));
  const copy = (path: string, project: boolean): Copy => ({ path, name: basename(path), project });
  // A bare repository has no files of its own, and git names no commit for it.
  return { list: [...dated.map(({ w }) => copy(w.path, false)), ...(main?.head ? [copy(main.path, true)] : [])] };
}

/** The words for each copy, by path. Two folders of one ticket are told apart by their names. */
export function labels(copies: readonly Copy[], tickets: Tickets | null): Map<string, string> {
  const plain = copies.map((c) => {
    if (c.project) return 'This project: not committed';
    const ticket = ticketsOf(c.name, tickets)[0];
    return ticket?.title ? `${ticket.id}: ${ticket.title}` : c.name;
  });
  return new Map(copies.map((c, i) => [c.path, plain.indexOf(plain[i]!) !== plain.lastIndexOf(plain[i]!) ? `${plain[i]} (${c.name})` : plain[i]!]));
}
