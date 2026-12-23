// Reads the Work queue plugin. It is Helenite's own and this is not a documented API, so every step is guarded.
import type { QueueTicket } from './tickets';

interface Queue {
  snapshot: { tickets: readonly QueueTicket[] };
  self: { id: string };
  openTicket?(id: string): Promise<boolean>;
}

function find(getPlugin: (id: string) => unknown): Queue | null {
  const q = getPlugin('core-work-queue') as Partial<Queue> | null | undefined;
  return q && Array.isArray(q.snapshot?.tickets) && typeof q.self?.id === 'string' ? (q as Queue) : null;
}

/** The tickets and the project they are seen from. Null when the queue is off, or shaped differently. */
export function readQueue(getPlugin: (id: string) => unknown): { tickets: readonly QueueTicket[]; project: string } | null {
  const q = find(getPlugin);
  return q && { tickets: q.snapshot.tickets, project: q.self.id };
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
