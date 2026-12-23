// Reads the Work queue plugin. It is Helenite's own and this is not a documented API, so every step is guarded.

export interface Ticket {
  id: string;
  title: string;
  status: string;
}

interface Queue {
  snapshot: { all: readonly Ticket[] };
  openTicket(id: string): Promise<boolean>;
}

function find(getPlugin: (id: string) => unknown): Queue | null {
  const q = getPlugin('core-work-queue') as Partial<Queue> | null | undefined;
  return q && Array.isArray(q.snapshot?.all) && typeof q.openTicket === 'function' ? (q as Queue) : null;
}

export type Lookup = ReadonlyMap<string, Ticket>;

const NONE: Lookup = new Map();

/** Every project's tickets by id. The queue replaces its list on each change, so each list is indexed once. */
export function ticketReader(getPlugin: (id: string) => unknown): () => Lookup {
  let list: readonly Ticket[] | null = null;
  let byId = NONE;
  return () => {
    const all = find(getPlugin)?.snapshot.all;
    if (!all) return NONE;
    if (all !== list) {
      list = all;
      byId = new Map(all.filter((t) => typeof t?.id === 'string').map((t) => [t.id, t]));
    }
    return byId;
  };
}

export async function openTicket(getPlugin: (id: string) => unknown, id: string): Promise<boolean> {
  try {
    return !!(await find(getPlugin)?.openTicket(id));
  } catch {
    return false;
  }
}
