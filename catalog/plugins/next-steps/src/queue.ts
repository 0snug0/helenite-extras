// Reads the Work queue plugin. It is Helenite's own and this is not a documented API, so every step is guarded.
import type { StepTicket } from './steps';

interface Queue {
  snapshot: { tickets: readonly StepTicket[] };
  openTicket?(id: string): Promise<boolean>;
}

function find(getPlugin: (id: string) => unknown): Queue | null {
  const q = getPlugin('core-work-queue') as Partial<Queue> | null | undefined;
  return q && Array.isArray(q.snapshot?.tickets) ? (q as Queue) : null;
}

/** Null when the queue is off, or shaped differently. */
export function readTickets(getPlugin: (id: string) => unknown): readonly StepTicket[] | null {
  return find(getPlugin)?.snapshot.tickets ?? null;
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
