// The open project's notes, agent sessions among them.
import type { App } from 'obsidian';
import type { MapNote } from './graph';

const text = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

export function readNotes(app: App): MapNote[] {
  return app.vault.getMarkdownFiles().map((file) => {
    const fm = app.metadataCache.getFileCache(file)?.frontmatter;
    const made = [file.stat.ctime, file.stat.mtime, Date.parse(text(fm?.created) || text(fm?.started))].filter((t) => t > 0);
    const at = made.length ? Math.min(...made) : Date.now();
    if (fm?.helenite !== 'session') return { path: file.path, title: file.basename, at };
    // After a /clear a session has two ids: the one Helenite started it under and Claude Code's own.
    const session = [text(fm.helenite_session), text(fm.session_id)].filter(Boolean);
    return { path: file.path, title: text(fm.title) || file.basename, at, session };
  });
}
