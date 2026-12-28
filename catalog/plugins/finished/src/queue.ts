// Reads the Work queue plugin. It is Helenite's own and this is not a documented API, so every step is guarded.
import type { QueueTicket } from './days';

interface Queue {
  snapshot: { tickets?: readonly QueueTicket[]; all?: readonly QueueTicket[] };
  vaultId?(): string;
  openTicket?(id: string): Promise<boolean>;
}

function find(getPlugin: (id: string) => unknown): Queue | null {
  const q = getPlugin('core-work-queue') as Partial<Queue> | null | undefined;
  return q && Array.isArray(q.snapshot?.tickets) ? (q as Queue) : null;
}

/**
 * Every project's tickets (`all`; `tickets` is only the open project's) and the open project's id.
 * Null when the queue is off, or shaped differently.
 */
export function readQueue(getPlugin: (id: string) => unknown): { tickets: readonly QueueTicket[]; here: string | null } | null {
  const q = find(getPlugin);
  if (!q) return null;
  let here: unknown = null;
  try {
    here = q.vaultId?.();
  } catch {
    /* no project filter then */
  }
  const tickets = Array.isArray(q.snapshot.all) ? q.snapshot.all : q.snapshot.tickets!;
  return { tickets, here: typeof here === 'string' && here ? here : null };
}

export async function openTicket(getPlugin: (id: string) => unknown, id: string): Promise<boolean> {
  const queue = find(getPlugin);
  if (typeof queue?.openTicket !== 'function') return false;
  try {
    return !!(await queue.openTicket(id));
  } catch {
    return false;
  }
}
