// Reads the Work queue plugin. It is Helenite's own and this is not a documented API, so every step is guarded.
import type { Ticket, Tickets } from './sort';

type GetPlugin = (id: string) => unknown;

interface Queue {
  snapshot: { all: readonly Ticket[] };
  liveSessions?(): Promise<{ sessionId: string; exited?: boolean }[] | null>;
  openTicket?(id: string): Promise<boolean>;
  reply?(id: string, text: string): Promise<string | null>;
}

function find(getPlugin: GetPlugin): Queue | null {
  const q = getPlugin('core-work-queue') as Partial<Queue> | null | undefined;
  return q && Array.isArray(q.snapshot?.all) ? (q as Queue) : null;
}

/** Every project's tickets by id in lower case, as folders are named; null when the queue is off, or shaped differently. */
export function readTickets(getPlugin: GetPlugin): Tickets | null {
  const all = find(getPlugin)?.snapshot.all;
  if (!all) return null;
  const out = new Map<string, Ticket[]>();
  for (const t of all) {
    if (typeof t?.id !== 'string') continue;
    const id = t.id.toLowerCase();
    out.set(id, [...(out.get(id) ?? []), t]);
  }
  return out;
}

/** The ids of the open sessions; null when that cannot be told (yet). */
export async function readSessions(getPlugin: GetPlugin): Promise<ReadonlySet<string> | null> {
  try {
    const list = await find(getPlugin)?.liveSessions?.();
    return Array.isArray(list) ? new Set(list.filter((s) => !s.exited).map((s) => s.sessionId)) : null;
  } catch {
    return null;
  }
}

export async function openTicket(getPlugin: GetPlugin, id: string): Promise<boolean> {
  try {
    return !!(await find(getPlugin)?.openTicket?.(id));
  } catch {
    return false;
  }
}

/** Puts a comment of the user's on a ticket, which its session then gets; null when the queue is off or cannot. */
export function replyTo(getPlugin: GetPlugin): ((id: string, text: string) => Promise<string | null>) | null {
  const queue = find(getPlugin);
  return typeof queue?.reply === 'function' ? async (id, text) => (await queue.reply!(id, text)) ?? null : null;
}
