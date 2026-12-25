// A session's note and tab in this window.
import { TFile, type App, type WorkspaceLeaf } from 'obsidian';
import type { Note } from './rules';

const text = (v: unknown) => (typeof v === 'string' && v && v !== 'null' ? v : undefined);

function frontmatter(app: App, file: TFile): Record<string, unknown> | undefined {
  return app.metadataCache.getFileCache(file)?.frontmatter as Record<string, unknown> | undefined;
}

/** `Chats/<id>.md`, else the session note that names the id (it was renamed). */
export function noteFile(app: App, sessionId: string): TFile | null {
  const byName = app.vault.getAbstractFileByPath(`Chats/${sessionId}.md`);
  if (byName instanceof TFile) return byName;
  return app.vault.getMarkdownFiles().find((f) => {
    const fm = frontmatter(app, f);
    return fm?.helenite === 'session' && (fm.helenite_session === sessionId || fm.session_id === sessionId);
  }) ?? null;
}

export async function readNote(app: App, sessionId: string): Promise<Note | null> {
  const file = noteFile(app, sessionId);
  if (!file) return null;
  const fm = frontmatter(app, file);
  return { path: file.path, title: text(fm?.title), origin: text(fm?.origin) };
}

/** Every document this window draws in: its own and its popouts'. */
export function documents(app: App, ...own: Document[]): Set<Document> {
  const docs = new Set<Document>(own);
  app.workspace.iterateAllLeaves((leaf) => {
    const doc = leaf.view?.containerEl?.ownerDocument;
    if (doc) docs.add(doc);
  });
  return docs;
}

export const isInFront = (docs: Iterable<Document>): boolean => [...docs].some((d) => !d.hidden && d.hasFocus());

/** The session's tab; with none, its note in a new tab. */
export async function openSession(app: App, sessionId: string, tabId: string | undefined, notePath: string | undefined): Promise<void> {
  let tab: WorkspaceLeaf | null = null;
  app.workspace.iterateAllLeaves((leaf) => {
    const state = leaf.view?.getState?.() as { sessionId?: unknown; tabId?: unknown } | undefined;
    if (!tab && state && (state.sessionId === sessionId || (!!tabId && state.tabId === tabId))) tab = leaf;
  });
  if (tab) {
    await app.workspace.revealLeaf(tab);
    app.workspace.setActiveLeaf(tab, { focus: true });
    return;
  }
  const file = notePath ? app.vault.getAbstractFileByPath(notePath) : null;
  if (file instanceof TFile) await app.workspace.getLeaf('tab').openFile(file);
}
