// The sessions' notes and tabs in this window.
import { TFile, type App, type WorkspaceLeaf } from 'obsidian';
import { sessionName, type SessionNote } from './sessions';

const text = (v: unknown) => (typeof v === 'string' && v && v !== 'null' ? v : undefined);

interface Known extends SessionNote {
  file: TFile;
  ids: string[];
}

function sessionNotes(app: App): Known[] {
  return app.vault.getMarkdownFiles().flatMap((file) => {
    const fm = app.metadataCache.getFileCache(file)?.frontmatter as Record<string, unknown> | undefined;
    if (fm?.helenite !== 'session') return [];
    const ids = [text(fm.helenite_session), text(fm.session_id)].filter((id): id is string => !!id);
    if (!ids.length) return [];
    return [{ file, ids, id: ids[0]!, name: sessionName(text(fm.title) ?? file.basename, text(fm.origin)), transcript: text(fm.transcript_path) ?? '' }];
  });
}

export const withTranscript = (app: App): SessionNote[] => sessionNotes(app).filter((n) => n.transcript);

function tabs(app: App): Map<string, WorkspaceLeaf> {
  const out = new Map<string, WorkspaceLeaf>();
  app.workspace.iterateAllLeaves((leaf) => {
    const id = text((leaf.view?.getState?.() as { sessionId?: unknown } | undefined)?.sessionId);
    if (id && !out.has(id)) out.set(id, leaf);
  });
  return out;
}

/** The ids of the sessions that have a tab or a note to open. */
export const openable = (app: App): Set<string> => new Set([...tabs(app).keys(), ...sessionNotes(app).flatMap((n) => n.ids)]);

/** Shows the session's tab; with none, its note in a new tab. False when neither is there. */
export async function openSession(app: App, id: string): Promise<boolean> {
  const note = sessionNotes(app).find((n) => n.ids.includes(id));
  const open = tabs(app);
  const tab = [id, ...(note?.ids ?? [])].map((i) => open.get(i)).find((l) => l);
  if (tab) {
    await app.workspace.revealLeaf(tab);
    app.workspace.setActiveLeaf(tab, { focus: true });
  } else if (note) await app.workspace.getLeaf('tab').openFile(note.file);
  return !!(tab || note);
}

/** The folders of Helenite's other Claude accounts. Not a documented API, so each step checks that it is there. */
export function accountDirs(app: App): string[] {
  const accounts: unknown = (app as any).plugins?.getPlugin?.('core-terminal')?.launcher?.accounts;
  return Array.isArray(accounts) ? accounts.map((a) => a?.dir).filter((d): d is string => typeof d === 'string' && d.startsWith('/')) : [];
}
