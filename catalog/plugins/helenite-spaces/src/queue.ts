// Reads the Work queue plugin. It is Helenite's own and this is not a documented API, so every step is guarded.
import type { QueueTicket } from './tickets';

interface Queue {
  snapshot: { tickets: readonly QueueTicket[] };
  vaultId?(): string;
  openTicket?(id: string): Promise<boolean>;
}

type GetPlugin = (id: string) => unknown;

function find(getPlugin: GetPlugin): Queue | null {
  const q = getPlugin('core-work-queue') as Partial<Queue> | null | undefined;
  return q && Array.isArray(q.snapshot?.tickets) ? (q as Queue) : null;
}

/** The tickets this project sees and its id. Null when the queue is off, or shaped differently. */
export function readQueue(getPlugin: GetPlugin): { tickets: readonly QueueTicket[]; here: string | null } | null {
  const q = find(getPlugin);
  if (!q) return null;
  let here: unknown = null;
  try {
    here = q.vaultId?.();
  } catch {
    /* every ticket it sees, then */
  }
  return { tickets: q.snapshot.tickets, here: typeof here === 'string' && here ? here : null };
}

export async function openTicket(getPlugin: GetPlugin, id: string): Promise<boolean> {
  const q = find(getPlugin);
  if (typeof q?.openTicket !== 'function') return false;
  try {
    return !!(await q.openTicket(id));
  } catch {
    return false;
  }
}
