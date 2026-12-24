// Whether anyone is using a worktree: a git lock, a program running from it, or a project opened from it. Ported from
// plugins/core-work-queue/src/worktrees/in-use.ts in the helenite repository. Sessions of its ticket are in sort.ts.
import type { Worktree } from './git';
import { failed } from './loss';
import { real, within } from './paths';
import type { Run } from './run';
import type { Reason } from './sort';

/** The lock Claude Code puts on a session's worktree. A session that is killed leaves it behind. */
const CLAUDE_LOCK = /^claude (?:session|agent) \S+ \(pid (\d+)(?: start [^)]*)?\)$/;

/** A process that cannot be signalled for another reason than being gone is there. */
function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code !== 'ESRCH';
  }
}

/** The lock when it still holds: anything but a Claude Code lock whose process is gone. */
function heldLock(w: Worktree): Reason | null {
  if (w.locked === undefined) return null;
  const pid = Number(CLAUDE_LOCK.exec(w.locked)?.[1]);
  if (pid && !alive(pid)) return null;
  if (pid) return { text: 'Session is open', detail: `A Claude Code session has it locked: ${w.locked}`, tone: 'success' };
  return { text: 'Locked', detail: w.locked ? `Locked: ${w.locked}` : 'Locked, with no reason given', tone: 'success' };
}

/** What every worktree is held against. */
export interface Around {
  /** Every process's working folder, and the programs and libraries it runs. */
  running: string[] | { error: string };
  /** The folders projects are opened from. */
  roots: string[] | { error: string };
}

export async function lookAround(run: Run, roots: () => Promise<string[]>): Promise<Around> {
  const open = await roots().then(
    (list) => list.filter(Boolean).map(real),
    (e: unknown) => ({ error: `Cannot tell which projects are open: ${e instanceof Error ? e.message : String(e)}` }),
  );
  // Run from the root folder, or lsof would find itself in a worktree. It exits 1 on a warning with the list whole; any
  // other failure may have cut it off.
  const r = await run('lsof', ['-w', '-d', 'cwd,txt', '-Fn'], '/', { timeout: 60_000 });
  const running = r.stdout.split('\n').filter((l) => l.startsWith('n')).map((l) => l.slice(1));
  const whole = (r.code === 0 || r.code === 1) && running.length > 0;
  return { roots: open, running: whole ? running : { error: `Cannot list the running programs: ${r.stderr.trim()}` } };
}

/** Why `w` is in use, or null. `unsure`: that could not be found out. */
export function inUse(w: Worktree, around: Around): { used: Reason | null; unsure: Reason | null } {
  const folder = real(w.path);
  const lock = heldLock(w);
  if (lock) return { used: lock, unsure: null };
  const { roots, running } = around;
  if (Array.isArray(roots) && roots.some((r) => within(r, folder))) return { used: { text: 'Project is open', detail: 'A project is opened from it', tone: 'success' }, unsure: null };
  if (Array.isArray(running) && running.some((p) => within(p, folder))) return { used: { text: 'Program running', detail: 'A program is running from it', tone: 'success' }, unsure: null };
  const error = !Array.isArray(roots) ? roots.error : !Array.isArray(running) ? running.error : null;
  return { used: null, unsure: error ? failed(error) : null };
}
