// The dots and lines of the map, from plain data: tickets, session notes and the links between notes.
export type Kind = 'ticket' | 'session' | 'note';
export const KINDS: readonly Kind[] = ['ticket', 'session', 'note'];

/** What the map reads of a queue ticket. */
export interface QueueTicket {
  id: string;
  title: string;
  status: string;
  /** The id of the project that owns it. */
  vault: string;
  created?: string;
  closed?: string;
  /** Who filed it: a session's id, or a word such as "user". */
  by?: string;
  /** The session that works or worked it. */
  session?: string;
  parent?: string;
  blockers?: readonly string[];
  kind?: string;
  /** Markdown files, as paths in the project that owns it. */
  docs?: readonly string[];
  moves?: readonly { to: string; at: string }[];
}

export interface MapNote {
  path: string;
  title: string;
  /** When it was made, in ms. */
  at: number;
  /** Set on an agent session's note: the ids it goes by. */
  session?: readonly string[];
}

export interface Dot {
  key: string;
  kind: Kind;
  title: string;
  /** The first day it is on the map, in ms. */
  at: number;
  /** An initiative: drawn big, with its name. */
  big: boolean;
  /** How many dots it is joined to. */
  links: number;
  ticket?: QueueTicket;
  path?: string;
  /** A session's ids, to look up whether it is working. */
  ids?: readonly string[];
}

export interface Graph {
  dots: Dot[];
  /** Pairs of indexes into `dots`, each pair once. */
  links: [number, number][];
}

export interface GraphInput {
  tickets: readonly QueueTicket[];
  /** The open project's id. Null when it is not known: then no ticket's documents are looked up. */
  here: string | null;
  /** Every project's tickets, not only the open one's. */
  all: boolean;
  /** Notes of the open project, session notes among them. */
  notes: readonly MapNote[];
  /** `metadataCache.resolvedLinks`: for each note, the files it links to. */
  resolved: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

const time = (iso: string | undefined): number => Date.parse(iso ?? '');

export function buildGraph({ tickets, here, all, notes, resolved }: GraphInput): Graph {
  const dots: Dot[] = [];
  const add = (d: Omit<Dot, 'links' | 'big'> & { big?: boolean }): number => dots.push({ big: false, ...d, links: 0 }) - 1;

  const byId = new Map<string, number>();
  for (const t of tickets) {
    if ((!all && here !== null && t.vault !== here) || byId.has(t.id)) continue;
    const at = [time(t.created), time(t.moves?.[0]?.at), time(t.closed)].find(Number.isFinite) ?? 0;
    byId.set(t.id, add({ key: `ticket:${t.id}`, kind: 'ticket', title: `${t.id} ${t.title}`, at, big: t.kind === 'initiative', ticket: t }));
  }
  const byPath = new Map<string, number>();
  const bySession = new Map<string, number>();
  for (const n of notes) {
    const kind = n.session ? 'session' : 'note';
    const i = add({ key: `${kind}:${n.path}`, kind, title: n.title, at: n.at, path: n.path, ids: n.session });
    byPath.set(n.path, i);
    for (const id of n.session ?? []) if (id && !bySession.has(id)) bySession.set(id, i);
  }

  const seen = new Set<string>();
  const links: [number, number][] = [];
  const join = (a: number | undefined, b: number | undefined): void => {
    if (a === undefined || b === undefined || a === b) return;
    const pair = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (seen.has(pair)) return;
    seen.add(pair);
    links.push([a, b]);
  };
  for (const [id, i] of byId) {
    const t = dots[i]!.ticket!;
    join(byId.get(t.parent ?? ''), i);
    for (const b of t.blockers ?? []) join(byId.get(b), i);
    join(bySession.get(t.by ?? ''), byId.get(id));
    join(i, bySession.get(t.session ?? ''));
    // The paths are in the project that owns the ticket, and only the open one's notes are here.
    if (t.vault !== here) continue;
    for (const path of t.docs ?? []) {
      const doc = byPath.get(path);
      join(i, doc);
      // Git writes a file anew, which makes it look new. By the time its ticket closed, the document was there.
      const closed = time(t.closed);
      if (doc !== undefined && closed < dots[doc]!.at) dots[doc]!.at = closed;
    }
  }
  for (const [from, to] of Object.entries(resolved)) {
    const a = byPath.get(from);
    if (a !== undefined) for (const path of Object.keys(to)) join(a, byPath.get(path));
  }

  // Dots with no links are left out.
  for (const [a, b] of links) {
    dots[a]!.links++;
    dots[b]!.links++;
  }
  const at = new Map<number, number>();
  const kept = dots.filter((d, i) => d.links > 0 && at.set(i, at.size));
  return { dots: kept, links: links.map(([a, b]) => [at.get(a)!, at.get(b)!]) };
}

/** For each dot, the dots it is joined to. */
export function neighbours(g: Graph): number[][] {
  const near: number[][] = g.dots.map(() => []);
  for (const [a, b] of g.links) {
    near[a]!.push(b);
    near[b]!.push(a);
  }
  return near;
}
