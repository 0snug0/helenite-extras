// The linking notes and sessions, as rows. Pure.

export interface Ref {
  link?: string;
  position?: { start: { line: number; col: number }; end: { line: number; col: number } };
}

export interface Source {
  path: string;
  /** Its frontmatter. */
  frontmatter?: Record<string, unknown>;
  /** When the file was made, in milliseconds. */
  ctime: number;
  refs: readonly Ref[];
}

/** A link's place: its line (from 0) and column, or null when it is in the note's properties. */
export type Place = { line: number; col: number; end: number } | null;

export interface NoteRow {
  path: string;
  name: string;
  at: Place;
}

export interface SessionRow {
  path: string;
  name: string;
  at: Place;
  /** When the session started, in milliseconds. */
  time: number;
}

export const baseName = (path: string): string => path.split('/').at(-1)!.replace(/\.md$/i, '');

export const isSession = (s: Pick<Source, 'path' | 'frontmatter'>): boolean => s.path.startsWith('Chats/') && s.frontmatter?.helenite === 'session';

/** Each linking line once, in the note's order; a link in the properties only counts when there is no other. */
export function places(refs: readonly Ref[]): Place[] {
  const lines = new Map<number, NonNullable<Place>>();
  for (const r of refs) {
    const p = r.position;
    if (!p || lines.has(p.start.line)) continue;
    lines.set(p.start.line, { line: p.start.line, col: p.start.col, end: p.end.line === p.start.line ? p.end.col : p.start.col });
  }
  const out: Place[] = [...lines.values()].sort((a, b) => a!.line - b!.line);
  return out.length ? out : [null];
}

/** Notes get a row for each linking line, by name; sessions one row each, newest first. The open note itself is left out. */
export function rows(sources: readonly Source[], open: string): { notes: NoteRow[]; sessions: SessionRow[] } {
  const notes: NoteRow[] = [];
  const sessions: SessionRow[] = [];
  for (const s of sources) {
    if (s.path === open) continue;
    if (isSession(s)) {
      const { title, created } = s.frontmatter!;
      const made = typeof created === 'string' || created instanceof Date ? new Date(created).getTime() : NaN;
      sessions.push({ path: s.path, name: typeof title === 'string' && title.trim() ? title : baseName(s.path), at: places(s.refs)[0]!, time: Number.isFinite(made) ? made : s.ctime });
    } else for (const at of places(s.refs)) notes.push({ path: s.path, name: baseName(s.path), at });
  }
  notes.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) || a.path.localeCompare(b.path) || (a.at?.line ?? 0) - (b.at?.line ?? 0));
  sessions.sort((a, b) => b.time - a.time || a.path.localeCompare(b.path));
  return { notes, sessions };
}

/** Markdown read as plain words: link and list marks go, the words stay. */
function plain(s: string): string {
  return s
    .replace(/!?\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2')
    .replace(/!?\[\[([^\]]*)\]\]/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|~~|==|`)/g, '');
}

/** How far into a line a link may start before the line is cut to show it. */
const LEAD = 30;

/** The line a link is in, as plain words, cut before the link when it would be out of sight. */
export function snippet(text: string, at: Place): string {
  if (!at) return 'In its properties';
  const line = text.split('\n')[at.line] ?? '';
  const marks = /^\s*(?:(?:>|#{1,6}|[-*+]|\d+[.)])\s+|\[.\]\s+|\[![\w-]+\][+-]?\s*)*/;
  const lead = marks.exec(line)![0].length;
  const before = plain(line.slice(lead, at.col));
  const rest = plain(line.slice(Math.max(lead, at.col)));
  if (before.length <= LEAD) return (before + rest).trim();
  const cut = before.slice(-LEAD);
  const space = cut.indexOf(' ');
  return `…${space < 0 ? cut : cut.slice(space + 1)}${rest}`.trim();
}
