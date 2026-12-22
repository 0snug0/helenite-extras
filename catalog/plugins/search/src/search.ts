// One search over the notes: which notes, in what order, and a run that stops as soon as it is cancelled. Pure.
import { matcher, type LineHit, type Query } from './query';

/** Where Helenite keeps agent sessions. */
export const SESSIONS = 'Chats/';
/** A search stops here: past it, another word helps more than more notes. */
export const MAX_NOTES = 200;
/** Notes read together. */
const BATCH = 16;
/** Longest stretch of work before the window gets a turn, in ms. */
const SLICE = 12;

export interface Note {
  path: string;
  stat: { mtime: number };
}

export interface NoteHit<N extends Note = Note> {
  note: N;
  lines: LineHit[];
}

export interface Outcome {
  /** It stopped at the limit, so more notes may match. */
  limited: boolean;
}

export interface RunOptions<N extends Note> {
  notes: N[];
  query: Query;
  read: (note: N) => Promise<string>;
  /** Called with each group of matching notes, in order. */
  onHits: (hits: NoteHit<N>[]) => void;
  signal: AbortSignal;
  limit?: number;
}

export const isSession = (note: { path: string }): boolean => note.path.startsWith(SESSIONS);

/** The notes to search, the last changed first. */
export function pickNotes<N extends Note>(notes: N[], sessions: boolean): N[] {
  return notes.filter((n) => sessions || !isSession(n)).sort((a, b) => b.stat.mtime - a.stat.mtime);
}

const breathe = () => new Promise<void>((done) => setTimeout(done, 0));

/** Searches the notes in order. Resolves null when it was cancelled; nothing is reported after that. */
export async function runSearch<N extends Note>(o: RunOptions<N>): Promise<Outcome | null> {
  const limit = o.limit ?? MAX_NOTES;
  const match = matcher(o.query);
  let found = 0;
  let since = performance.now();
  for (let i = 0; i < o.notes.length; i += BATCH) {
    const batch = o.notes.slice(i, i + BATCH);
    // A note deleted or unreadable since the list was made is skipped, not an error.
    const texts = await Promise.all(batch.map((n) => o.read(n).catch(() => '')));
    if (o.signal.aborted) return null;
    const hits: NoteHit<N>[] = [];
    let limited = false;
    for (let k = 0; k < batch.length; k++) {
      if (performance.now() - since > SLICE) {
        await breathe();
        if (o.signal.aborted) return null;
        since = performance.now();
      }
      const lines = match(texts[k]);
      if (!lines.length) continue;
      if (found === limit) {
        limited = true;
        break;
      }
      found++;
      hits.push({ note: batch[k], lines });
    }
    if (hits.length) o.onHits(hits);
    if (limited) return { limited };
  }
  return { limited: false };
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** The line over the results. */
export function summary(hits: NoteHit[], limited: boolean): string {
  const matches = count(hits.reduce((n, h) => n + h.lines.length, 0), 'match', 'matches');
  if (limited) return `${matches}. Stopped at ${count(hits.length, 'note', 'notes')}: add a word to narrow it.`;
  return `${matches} in ${count(hits.length, 'note', 'notes')}`;
}

/** What to say when nothing matched. `skipped`: there are agent sessions and they were left out. */
export function nothingFound(query: Query, skipped: boolean): string {
  const words = query.terms.map((t) => `“${t}”`).join(' and ');
  return `No note contains ${words}.${skipped ? ' Agent sessions were not searched.' : ''}`;
}
