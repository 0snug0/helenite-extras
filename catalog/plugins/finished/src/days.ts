// Which tickets were finished on which day. The queue stores `closed` in UTC; a day here is your local day.
export interface QueueTicket {
  id: string;
  title: string;
  status: string;
  /** ISO time the ticket was closed. */
  closed?: string;
  /** The id of the project that owns it. */
  vault: string;
}

export interface Finished {
  id: string;
  title: string;
  at: number;
}

export interface ProjectGroup {
  vault: string;
  tickets: Finished[];
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** "YYYY-MM-DD" of a time, in local time. */
export const dayKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * Done tickets (not dropped) by local day, then by project. Projects and their tickets are the last finished first.
 * `only` keeps one project.
 */
export function finishedByDay(tickets: readonly QueueTicket[], only?: string): Map<string, ProjectGroup[]> {
  const done = tickets
    .filter((t) => t.status === 'done' && (only === undefined || t.vault === only))
    .map((t) => ({ t, at: Date.parse(t.closed ?? '') }))
    .filter((x) => Number.isFinite(x.at))
    .sort((a, b) => b.at - a.at);
  const days = new Map<string, ProjectGroup[]>();
  for (const { t, at } of done) {
    const key = dayKey(new Date(at));
    let groups = days.get(key);
    if (!groups) days.set(key, (groups = []));
    let group = groups.find((g) => g.vault === t.vault);
    if (!group) groups.push((group = { vault: t.vault, tickets: [] }));
    group.tickets.push({ id: t.id, title: t.title, at });
  }
  return days;
}

export const countOf = (groups: readonly ProjectGroup[] | undefined): number => (groups ?? []).reduce((n, g) => n + g.tickets.length, 0);
