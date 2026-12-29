// What `;` in the box asks for, and which messages that is.
import type { Message } from './messages';

export const KEY = ';';

/** What follows the `;` that starts the box; null when the box does not ask. */
export function queryOf(box: string): string | null {
  return box.startsWith(KEY) && !box.includes('\n') ? box.slice(KEY.length) : null;
}

/** Names that start with the query first, then names that contain it, each in your order. */
export function match(all: readonly Message[], query: string): Message[] {
  const q = query.toLowerCase();
  const names = all.map((m) => m.name.toLowerCase());
  return [...all.filter((_, i) => names[i]!.startsWith(q)), ...all.filter((_, i) => !names[i]!.startsWith(q) && names[i]!.includes(q))];
}
