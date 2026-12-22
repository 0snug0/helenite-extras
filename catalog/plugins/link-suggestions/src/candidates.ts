// The vault's notes as candidates for the list, with aliases and agent sessions read from frontmatter.
import type { App, TFile } from 'obsidian';
import type { Candidate } from './match';

function aliasList(value: unknown): string[] {
  const list = typeof value === 'string' ? value.split(',') : Array.isArray(value) ? value : [];
  return list.map((a) => String(a ?? '').trim()).filter(Boolean);
}

export function candidate(app: App, file: TFile): Candidate {
  const fm = app.metadataCache.getFileCache(file)?.frontmatter as Record<string, unknown> | undefined;
  const folder = file.path.slice(0, Math.max(0, file.path.length - file.name.length - 1));
  const base = { path: file.path, folder, mtime: file.stat.mtime, aliases: aliasList(fm?.aliases ?? fm?.alias) };
  if (fm?.helenite !== 'session') return { ...base, name: file.basename };
  const created = Date.parse(String(fm.created ?? '')) || file.stat.ctime;
  return { ...base, name: String(fm.title ?? '').trim() || file.basename, aliases: [], session: { created } };
}

export const candidates = (app: App): Candidate[] => app.vault.getMarkdownFiles().map((f) => candidate(app, f));
