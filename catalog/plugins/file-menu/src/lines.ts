// Which lines the menu of a file gets, and the text they copy. Plain functions: no app runtime.
export type Line = 'duplicate' | 'link' | 'path' | 'full-path' | 'open' | 'finder';

export interface Target {
  /** True for a folder, the project's own folder ("/") included. */
  folder: boolean;
  /** "md" for a note; empty for a file with no extension. */
  extension: string;
}

export const LINES: Record<Line, { title: string; icon: string }> = {
  duplicate: { title: 'Duplicate', icon: 'files' },
  link: { title: 'Copy link', icon: 'link' },
  path: { title: 'Copy path', icon: 'copy' },
  'full-path': { title: 'Copy full path', icon: 'copy' },
  open: { title: 'Open in default app', icon: 'app-window' },
  finder: { title: 'Show in Finder', icon: 'folder-open' },
};

export const isNote = (t: Target): boolean => !t.folder && t.extension.toLowerCase() === 'md';

export function linesFor(t: Target): Line[] {
  if (t.folder) return ['path', 'full-path', 'finder'];
  if (isNote(t)) return ['duplicate', 'link', 'path', 'full-path', 'finder'];
  return ['duplicate', 'path', 'full-path', 'open', 'finder'];
}

/**
 * The lines to add to a menu that already has `shown` titles. A Helenite that has its own "Show in Finder" also has a
 * "Copy path" that copies the full path, so neither is added again and ours says which path it copies.
 */
export function menuLines(t: Target, shown: string[]): { line: Line; title: string }[] {
  const own = shown.includes(LINES.finder.title);
  return linesFor(t)
    .filter((line) => !own || (line !== 'finder' && line !== 'full-path'))
    .map((line) => ({ line, title: own && line === 'path' ? 'Copy path from project' : LINES[line].title }));
}

/** The path from the project's folder; the project's own folder is ".". */
export const projectPath = (path: string): string => (path === '/' || path === '' ? '.' : path);

/** A file's path without its extension, and the extension: what `getAvailablePath` takes. */
export function splitExtension(path: string, extension: string): [string, string] {
  return extension ? [path.slice(0, -extension.length - 1), extension] : [path, ''];
}
