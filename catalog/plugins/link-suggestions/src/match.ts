// What the list shows and in what order: names that start with the word, then aliases, then other matches, then sessions.

export interface Candidate {
  path: string;
  /** The file name without `.md`, or an agent session's title. */
  name: string;
  /** Shown under the name; '' at the vault's root. */
  folder: string;
  aliases: string[];
  mtime: number;
  /** Set for an agent session note: when it started, for the row. */
  session?: { created: number };
}

export interface Row {
  kind: 'note' | 'alias' | 'session';
  candidate: Candidate;
  /** What the row is titled: the name, or the alias that matched. */
  title: string;
}

export const MAX_SESSIONS = 3;

const lower = (s: string) => s.toLocaleLowerCase();

/** Newest first, then by name. */
const byRecent = (a: Row, b: Row) => b.candidate.mtime - a.candidate.mtime || a.title.localeCompare(b.title);

export function matchNotes(candidates: Candidate[], query: string, limit = 30): Row[] {
  const q = lower(query.trim());
  const starts: Row[] = [];
  const aliases: Row[] = [];
  const others: Row[] = [];
  const sessions: Row[] = [];
  for (const candidate of candidates) {
    const name = lower(candidate.name);
    if (candidate.session) {
      if (name.includes(q)) sessions.push({ kind: 'session', candidate, title: candidate.name });
      continue;
    }
    if (name.startsWith(q)) {
      starts.push({ kind: 'note', candidate, title: candidate.name });
      continue;
    }
    const alias = q ? candidate.aliases.find((a) => lower(a).startsWith(q)) : undefined;
    if (alias !== undefined) {
      aliases.push({ kind: 'alias', candidate, title: alias });
      continue;
    }
    if (name.includes(q)) {
      others.push({ kind: 'note', candidate, title: candidate.name });
      continue;
    }
    const inside = candidate.aliases.find((a) => lower(a).includes(q));
    if (inside !== undefined) others.push({ kind: 'alias', candidate, title: inside });
    else if (lower(`${candidate.folder}/${candidate.name}`).includes(q)) others.push({ kind: 'note', candidate, title: candidate.name });
  }
  const last = sessions.sort(byRecent).slice(0, MAX_SESSIONS);
  const notes = [...starts.sort(byRecent), ...aliases.sort(byRecent), ...others.sort(byRecent)];
  return [...notes.slice(0, Math.max(0, limit - last.length)), ...last];
}

export interface Heading {
  heading: string;
  level: number;
}

export interface HeadingRow {
  heading: string;
  level: number;
  /** The headings it sits under, outermost first. */
  parents: string[];
}

/** A note's headings that match: those starting with the word first, each group in the note's order. */
export function matchHeadings(headings: Heading[], query: string, limit = 30): HeadingRow[] {
  const q = lower(query.trim());
  const open: Heading[] = [];
  const rows = headings.map((h) => {
    while (open.length && open[open.length - 1]!.level >= h.level) open.pop();
    const row = { heading: h.heading, level: h.level, parents: open.map((p) => p.heading) };
    open.push(h);
    return row;
  });
  const starts = rows.filter((r) => lower(r.heading).startsWith(q));
  const others = rows.filter((r) => !lower(r.heading).startsWith(q) && lower(r.heading).includes(q));
  return [...starts, ...others].slice(0, limit);
}
