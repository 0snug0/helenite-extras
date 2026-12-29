// A tickets space: this project's open tickets, those that need the user first.
import type { Tone } from 'helenite';
import type { Item, Page } from './page';

export interface QueueTicket {
  id: string;
  title: string;
  status: string;
  /** The project that works it. */
  vault: string;
  priority?: number;
  order?: number;
  kind?: string;
  archived?: boolean;
}

interface Look {
  icon: string;
  label: string;
  tone?: Tone;
}

/** The queue's states in the order they are listed, as its board names them. */
const LOOKS: Record<string, Look> = {
  review: { icon: 'circle-question-mark', label: 'Needs you', tone: 'warning' },
  doing: { icon: 'loader-circle', label: 'Working', tone: 'accent' },
  testing: { icon: 'loader-circle', label: 'Testing', tone: 'accent' },
  preparing: { icon: 'pencil-line', label: 'Writing spec', tone: 'accent' },
  'eng-ready': { icon: 'circle', label: 'Up next' },
  ready: { icon: 'circle', label: 'Up next' },
  backlog: { icon: 'circle-dashed', label: 'Backlog' },
};
/** Both of these are Up next. */
const RANK = new Map(['review', 'doing', 'testing', 'preparing', 'eng-ready', 'ready', 'backlog'].map((s, i) => [s, s === 'ready' ? i - 1 : i]));
const CLOSED = new Set(['done', 'dropped']);

const rank = (t: QueueTicket): number => RANK.get(t.status) ?? RANK.size;

export function openTickets(all: readonly QueueTicket[], project: string | null): QueueTicket[] {
  return all
    .filter((t) => !t.archived && !CLOSED.has(t.status) && (!project || t.vault === project))
    .sort((a, b) => rank(a) - rank(b) || (a.priority ?? 3) - (b.priority ?? 3) || (a.order ?? 0) - (b.order ?? 0) || a.id.localeCompare(b.id, undefined, { numeric: true }));
}

function ticketItem(t: QueueTicket): Item {
  const look = LOOKS[t.status] ?? { icon: 'circle', label: t.status };
  return { key: t.id, type: 'ticket', title: t.title, sub: `${t.id} · ${look.label}${t.kind === 'initiative' ? ' · Initiative' : ''}`, icon: look.icon, iconLabel: look.label, iconTone: look.tone };
}

/** `queue` is null while the Work queue plugin is off. */
export function ticketsPage(queue: { tickets: readonly QueueTicket[]; here: string | null } | null): Page {
  if (!queue) return { items: [], empty: 'Tickets need the Work queue plugin. Turn it on in Settings.' };
  return { items: openTickets(queue.tickets, queue.here).map(ticketItem), empty: 'No open tickets.' };
}
