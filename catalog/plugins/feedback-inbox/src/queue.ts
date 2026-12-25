// Reads the Work queue plugin. It is Helenite's own and this is not a documented API, so every step is guarded.
import type { MatchTicket } from './match';

const isTicket = (t: unknown): t is MatchTicket => {
  const x = t as Partial<MatchTicket> | null;
  return !!x && typeof x.id === 'string' && typeof x.status === 'string'
    && (x.body === undefined || typeof x.body === 'string') && (x.log === undefined || Array.isArray(x.log));
};

/** Every project's tickets as the queue holds them, so a new read of it is a new array. Null when off or changed. */
export function queueSnapshot(queue: unknown): readonly unknown[] | null {
  const all = (queue as { snapshot?: { all?: unknown } } | null | undefined)?.snapshot?.all;
  return Array.isArray(all) ? all : null;
}

export const tickets = (snapshot: readonly unknown[] | null): MatchTicket[] => snapshot?.filter(isTicket) ?? [];
