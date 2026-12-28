// The files that are changed in another copy of the project too: in the worktree of a ticket that is not finished, or in
// the project itself. Read with git, like the changes themselves; nothing here writes.
import { commitOf } from '../../worktrees/src/git';
import type { Run } from '../../worktrees/src/run';
import { isClosed, ticketsOf, type Tickets } from '../../worktrees/src/sort';
import { changedSince, readChanges, type Changes, type FileChange } from './changes';
import { labels, pool, type Copy } from './copies';

/** Another copy that changes the file, and the file's key there. */
export interface Place {
  copy: string;
  key: string;
}
export interface Shared {
  /** By the file's key, the places in the order of the copies. Only files with a place are in it. */
  files: Record<string, Place[]>;
  /** The copies that could not be read. */
  unread: string[];
}
export const NOTHING: Shared = { files: {}, unread: [] };

/** The open ticket a worktree is of, or undefined. */
const openTicket = (copy: Copy, tickets: Tickets | null) => {
  const ticket = copy.project ? undefined : ticketsOf(copy.name, tickets)[0];
  return ticket && !isClosed(ticket) ? ticket : undefined;
};

/** The copies `copy` is compared with: worktrees of other tickets that are not finished, and the project. */
export function othersOf(copy: Copy, copies: readonly Copy[], tickets: Tickets | null): Copy[] {
  const own = copy.project ? undefined : ticketsOf(copy.name, tickets)[0]?.id;
  return copies.filter((c) => {
    if (c.path === copy.path) return false;
    const ticket = openTicket(c, tickets);
    return c.project || (!!ticket && ticket.id !== own);
  });
}

/** Every name a file has or had. */
const names = (f: FileChange) => (f.from ? [f.path, f.from] : [f.path]);

/** The files of `changes` that were also changed since `parted`, each with all its names since then, the one it has now first. */
async function sinceParting(run: Run, copy: Copy, changes: Changes, parted: string): Promise<{ key: string; names: string[] }[]> {
  // What the copy got from the main branch, or from the branch it shares with the other, is in only one of the two lists.
  const since = changes.base === parted ? changes.files : [...(await changedSince(run, copy, parted)), ...changes.files.filter((f) => f.untracked)];
  const by = new Map<string, Set<string>>();
  for (const f of since) for (const n of names(f)) by.set(n, new Set([...(by.get(n) ?? []), ...names(f)]));
  return changes.files.flatMap((f) => (by.has(f.path) ? [{ key: f.key, names: [...new Set([f.path, ...by.get(f.path)!])] }] : []));
}

/** For each file of `mine` that `other` changed too since the two parted, its key there. Rejects when git cannot tell. */
async function meet(run: Run, copy: Copy, mine: Changes, head: string, other: Copy, copies: readonly Copy[]): Promise<Map<string, string>> {
  const [theirs, there] = await Promise.all([readChanges(run, other, copies), commitOf(run, other.path, 'HEAD')]);
  const found = new Map<string, string>();
  if (!theirs.files.length) return found;
  const base = await run('git', ['merge-base', head, there ?? ''], copy.path);
  if (base.code !== 0) throw new Error(base.stderr.trim() || 'The two have no commit in common.');
  const parted = base.stdout.trim();
  const [a, b] = await Promise.all([sinceParting(run, copy, mine, parted), sinceParting(run, other, theirs, parted)]);
  const by = new Map<string, string>();
  // The file that has the name now goes before one that had it.
  for (const pick of [(f: { names: string[] }) => f.names.slice(1), (f: { names: string[] }) => f.names.slice(0, 1)]) for (const f of b) for (const n of pick(f)) by.set(n, f.key);
  for (const f of a) {
    const hit = f.names.find((n) => by.has(n));
    if (hit !== undefined) found.set(f.key, by.get(hit)!);
  }
  return found;
}

/** Which files of `changes` are changed in `others` too. Never rejects: a copy that cannot be read is named in `unread`. */
export async function readShared(run: Run, copy: Copy, changes: Changes, others: readonly Copy[], copies: readonly Copy[], signal?: AbortSignal): Promise<Shared> {
  if (!changes.files.length || !others.length) return NOTHING;
  const head = await commitOf(run, copy.path, 'HEAD').catch(() => null);
  const met = await pool(others, 4, async (other) => {
    if (!head || signal?.aborted) return null;
    return meet(run, copy, changes, head, other, copies).catch(() => null);
  });
  const files: Shared['files'] = {};
  met.forEach((found, i) => {
    for (const [key, there] of found ?? []) (files[key] ??= []).push({ copy: others[i]!.path, key: there });
  });
  return { files, unread: others.filter((_, i) => !met[i]).map((c) => c.path) };
}

/** The files, those that are changed elsewhere too first. */
export const inOrder = (files: readonly FileChange[], shared: Shared): FileChange[] => [...files.filter((f) => shared.files[f.key]), ...files.filter((f) => !shared.files[f.key])];

/** "TRIPS-28, TRIPS-30 and in this project" */
function list(paths: ReadonlySet<string>, copies: readonly Copy[], tickets: Tickets | null): string {
  const there = copies.filter((c) => paths.has(c.path));
  const ids = [...new Set(there.filter((c) => !c.project).map((c) => openTicket(c, tickets)?.id ?? c.name))];
  const parts = there.some((c) => c.project) ? [...ids, 'in this project'] : [...ids];
  const last = parts.pop() ?? '';
  const text = parts.length ? `${parts.join(', ')} and ${last}` : last;
  return ids.length ? `in ${text}` : text;
}

/** The line above the files, or '' when there is nothing to say. */
export function summary(shared: Shared, copies: readonly Copy[], tickets: Tickets | null): string {
  const n = Object.keys(shared.files).length;
  const paths = new Set(Object.values(shared.files).flatMap((places) => places.map((p) => p.copy)));
  const out = shared.unread.length;
  return [
    n && `${n.toLocaleString('en')} ${n === 1 ? 'file is' : 'files are'} also changed ${list(paths, copies, tickets)}`,
    out && `${out.toLocaleString('en')} ${out === 1 ? 'copy' : 'copies'} could not be checked`,
  ].filter(Boolean).join('. ');
}

/** The tooltip of a file's icon. */
export function tooltip(places: readonly Place[], copies: readonly Copy[], tickets: Tickets | null): string {
  const only = places.length === 1 && copies.find((c) => c.path === places[0]!.copy);
  if (only) return only.project ? 'Also changed in this project, not committed' : `Also changed in ${labels(copies, tickets).get(only.path)}`;
  return `Also changed ${list(new Set(places.map((p) => p.copy)), copies, tickets)}`;
}
