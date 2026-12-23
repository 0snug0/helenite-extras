// What the pane shows for one note: the tickets, the linking lines and the linking sessions.
import { TFile, type App } from 'obsidian';
import { rows, snippet, type NoteRow, type SessionRow, type Source } from './links';
import { readQueue } from './queue';
import { ticketsFor, type LinkedTicket } from './tickets';

export interface Found {
  /** Null when the work queue is off. */
  tickets: LinkedTicket[] | null;
  notes: (NoteRow & { text: string })[];
  sessions: (SessionRow & { text: string })[];
  /** How many sessions there are in all: only the newest `limit` are read and listed. */
  sessionCount: number;
}

export async function collect(app: App, file: TFile, limit: number): Promise<Found> {
  const queue = readQueue((id) => (app as any).plugins?.getPlugin?.(id));
  const tickets = queue && ticketsFor(queue.tickets, queue.project, file.path, (p) => app.vault.getAbstractFileByPath(p) instanceof TFile);

  const backlinks = (app.metadataCache as any).getBacklinksForFile(file).data as Map<string, Source['refs']>;
  const sources: Source[] = [];
  for (const [path, refs] of backlinks) {
    const source = app.vault.getAbstractFileByPath(path);
    if (!(source instanceof TFile)) continue;
    sources.push({ path, refs, ctime: source.stat.ctime, frontmatter: app.metadataCache.getFileCache(source)?.frontmatter });
  }
  const all = rows(sources, file.path);
  const texts = new Map<string, Promise<string>>();
  const read = (path: string): Promise<string> => {
    let text = texts.get(path);
    if (!text) {
      const f = app.vault.getAbstractFileByPath(path);
      text = f instanceof TFile ? app.vault.cachedRead(f).catch(() => '') : Promise.resolve('');
      texts.set(path, text);
    }
    return text;
  };
  const withText = <T extends NoteRow | SessionRow>(list: T[]) => Promise.all(list.map(async (r) => ({ ...r, text: snippet(r.at ? await read(r.path) : '', r.at) })));
  return {
    tickets,
    notes: await withText(all.notes),
    sessions: await withText(all.sessions.slice(0, limit)),
    sessionCount: all.sessions.length,
  };
}
