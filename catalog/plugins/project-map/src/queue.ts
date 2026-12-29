// Reads the Work queue plugin. It is Helenite's own and this is not a documented API, so every step is guarded.
import type { QueueTicket } from './graph';

interface Queue {
  snapshot: { tickets?: readonly QueueTicket[]; all?: readonly QueueTicket[] };
  vaultId?(): string;
  openTicket?(id: string): Promise<boolean>;
}

export type GetPlugin = (id: string) => unknown;

function find(getPlugin: GetPlugin): Queue | null {
  const q = getPlugin('core-work-queue') as Partial<Queue> | null | undefined;
  return q && Array.isArray(q.snapshot?.tickets) ? (q as Queue) : null;
}

/** Every project's tickets and the open project's id. No tickets when the queue is off, or shaped differently. */
export function readQueue(getPlugin: GetPlugin): { tickets: readonly QueueTicket[]; here: string | null } {
  const q = find(getPlugin);
  if (!q) return { tickets: [], here: null };
  let here: unknown = null;
  try {
    here = q.vaultId?.();
  } catch {
    /* no project filter then */
  }
  const known = typeof here === 'string' && here ? here : null;
  // Without the project's id, its own list is all that can be told apart.
  const tickets = known && Array.isArray(q.snapshot.all) ? q.snapshot.all : q.snapshot.tickets!;
  return { tickets, here: known };
}

export async function openTicket(getPlugin: GetPlugin, id: string): Promise<boolean> {
  const queue = find(getPlugin);
  if (typeof queue?.openTicket !== 'function') return false;
  try {
    return !!(await queue.openTicket(id));
  } catch {
    return false;
  }
}
