// Which tickets point at a note. Pure.

export interface QueueTicket {
  id: string;
  title: string;
  status: string;
  /** The project it is worked in: its `docs` are paths of that project. */
  vault: string;
  docs?: readonly string[];
  /** The project's folder it is for, as a path inside it; `.` or absent is the project folder itself. */
  folder?: string;
  created?: string;
  resumeAt?: string;
}

export type Tone = 'default' | 'accent' | 'success' | 'warning';

export interface LinkedTicket {
  id: string;
  title: string;
  lane: string;
  tone: Tone;
}

/** The lane in the words the work queue's board uses. */
export function lane(t: Pick<QueueTicket, 'status' | 'resumeAt'>): { lane: string; tone: Tone } {
  switch (t.status) {
    case 'backlog': return { lane: 'Backlog', tone: 'default' };
    case 'ready': case 'preparing': case 'eng-ready': return { lane: 'Up next', tone: 'default' };
    case 'doing': case 'testing': return { lane: 'Working', tone: 'accent' };
    case 'review': return t.resumeAt ? { lane: 'Working', tone: 'accent' } : { lane: 'Needs you', tone: 'warning' };
    case 'done': return { lane: 'Done', tone: 'success' };
    case 'dropped': return { lane: 'Dropped', tone: 'default' };
    default: return { lane: t.status, tone: 'default' };
  }
}

/**
 * The file a ticket's doc path means here. A ticket for a folder that is its own repository keeps paths inside that
 * repository (with or without the folder's name in front), so that file is tried first, then the project's own.
 */
export function docFile(doc: string, folder: string | undefined, exists: (path: string) => boolean): string {
  const dir = folder?.replace(/\/+$/, '');
  if (!dir || dir === '.') return doc;
  const name = dir.split('/').at(-1)!;
  const bare = [dir, name].filter((p) => doc.startsWith(`${p}/`)).map((p) => doc.slice(p.length + 1));
  return [doc, ...bare].map((p) => `${dir}/${p}`).find(exists) ?? doc;
}

/** The project's tickets whose docs include `path`, newest first. Another project's ticket can name the same path: it is left out. */
export function ticketsFor(tickets: readonly QueueTicket[], project: string, path: string, exists: (path: string) => boolean): LinkedTicket[] {
  return tickets
    .filter((t) => t.vault === project && !!t.docs?.some((d) => docFile(d, t.folder, exists) === path))
    .sort((a, b) => String(b.created ?? '').localeCompare(String(a.created ?? '')) || b.id.localeCompare(a.id, undefined, { numeric: true }))
    .map((t) => ({ id: t.id, title: t.title, ...lane(t) }));
}
