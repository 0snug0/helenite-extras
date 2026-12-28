// Runs the check for who else changes the files on show: one at a time, the newest counts.
import { runCommand, type Run } from '../../worktrees/src/run';
import type { Tickets } from '../../worktrees/src/sort';
import type { Changes } from './changes';
import type { Copy } from './copies';
import { NOTHING, othersOf, readShared, type Shared } from './shared';

/** Runs programs until `signal` ends them. */
export const runUntil = (signal: AbortSignal): Run => (cmd, args, cwd, o) => runCommand(cmd, args, cwd, { ...o, signal });

export class Check {
  private under: AbortController | null = null;
  /** The copies the last one compared with. */
  private last = '';

  constructor(private tickets: () => Tickets | null) {}

  private others = (copy: Copy, copies: readonly Copy[]) => othersOf(copy, copies, this.tickets());

  /** Whether other copies count now than in the last check: a ticket was finished, or the tickets were not known yet. */
  stale(copy: Copy, copies: readonly Copy[]): boolean {
    return this.others(copy, copies).map((c) => c.path).join('\n') !== this.last;
  }

  /** Never rejects; null when it was stopped or another one took its place. */
  async start(copy: Copy, changes: Changes, copies: readonly Copy[]): Promise<Shared | null> {
    this.stop();
    const { signal } = (this.under = new AbortController());
    const others = this.others(copy, copies);
    this.last = others.map((c) => c.path).join('\n');
    const shared = await readShared(runUntil(signal), copy, changes, others, copies, signal).catch(() => NOTHING);
    return signal.aborted ? null : shared;
  }

  stop(): void {
    this.under?.abort();
  }
}
