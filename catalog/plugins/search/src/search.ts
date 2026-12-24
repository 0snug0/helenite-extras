// One search over the notes: which notes, in what order, and a run that stops as soon as it is cancelled. Pure.
import { compile, type LineHit, type Matcher, type Query } from './query';
import type { Message } from './transcript';

/** Where Helenite keeps agent sessions. */
export const SESSIONS = 'Chats/';
/** A search stops here: past it, another word helps more than more notes. */
export const MAX_NOTES = 200;
/** How many sessions, the newest first, have their conversation read as well as their note. */
export const MAX_CONVERSATIONS = 500;
/** Notes read together. */
const BATCH = 16;
/** Longest stretch of work before the window gets a turn, in ms. */
const SLICE = 12;

export interface Note {
  path: string;
  stat: { mtime: number };
}

/** A message of a session's conversation, and its lines that match. */
export interface SaidHit {
  message: Message;
  lines: LineHit[];
}

export interface NoteHit<N extends Note = Note> {
  note: N;
  lines: LineHit[];
  /** What was said in the session, for a session note. */
  said: SaidHit[];
}

export interface Outcome {
  /** It stopped at the limit, so more notes may match. */
  limited: boolean;
}

export interface RunOptions<N extends Note> {
  notes: N[];
  query: Query;
  read: (note: N) => Promise<string>;
  /** What was said in the session a note is about; empty for any other note. */
  conversation?: (note: N) => Promise<Message[]>;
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

/** How many lines matched. */
export const matches = (hit: NoteHit): number => hit.said.reduce((n, s) => n + s.lines.length, hit.lines.length);

/** A line without its quote marks and extra spaces: a session note quotes your first prompt. */
const plain = (line: string) => line.replace(/^[\s>]+/, '').trim().replace(/\s+/g, ' ');

/** Searches a note and its conversation as one text: a word may be in either. Null when a word is in neither. */
export function find(match: Matcher, text: string, conversation: Message[]): Pick<NoteHit, 'lines' | 'said'> | null {
  let missing = match.missing(text);
  for (const m of conversation) {
    if (!missing.length) break;
    missing = match.missing(m.text, missing);
  }
  if (missing.length) return null;
  const lines = match.lines(text);
  if (!conversation.length) return lines.length ? { lines, said: [] } : null;
  // The same words in the note and the conversation show once, as the note's line.
  const inNote = text.split(/\r?\n/);
  const shown = new Set(lines.map((l) => plain(inNote[l.line])));
  const said: SaidHit[] = [];
  for (const message of conversation) {
    const all = message.text.split(/\r?\n/);
    const own = match.lines(message.text).filter((l) => !shown.has(plain(all[l.line])));
    if (own.length) said.push({ message, lines: own });
  }
  return { lines, said };
}

const breathe = () => new Promise<void>((done) => setTimeout(done, 0));

/** Searches the notes in order. Resolves null when it was cancelled; nothing is reported after that. */
export async function runSearch<N extends Note>(o: RunOptions<N>): Promise<Outcome | null> {
  const limit = o.limit ?? MAX_NOTES;
  const match = compile(o.query);
  let found = 0;
  let since = performance.now();
  for (let i = 0; i < o.notes.length; i += BATCH) {
    const batch = o.notes.slice(i, i + BATCH);
    // A note deleted or unreadable since the list was made is skipped, not an error.
    const texts = await Promise.all(batch.map((n) => Promise.all([o.read(n).catch(() => ''), o.conversation?.(n).catch(() => []) ?? []])));
    if (o.signal.aborted) return null;
    const hits: NoteHit<N>[] = [];
    let limited = false;
    for (let k = 0; k < batch.length; k++) {
      if (performance.now() - since > SLICE) {
        await breathe();
        if (o.signal.aborted) return null;
        since = performance.now();
      }
      const hit = find(match, ...texts[k]);
      if (!hit) continue;
      if (found === limit) {
        limited = true;
        break;
      }
      found++;
      hits.push({ note: batch[k], ...hit });
    }
    if (hits.length) o.onHits(hits);
    if (limited) return { limited };
  }
  return { limited: false };
}

const count = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** Said when older conversations were left out. */
export const OLDER = `Conversations older than the newest ${MAX_CONVERSATIONS} were not searched.`;

/** The line over the results. `older`: there are more sessions than have their conversation read. */
export function summary(hits: NoteHit[], limited: boolean, older = false): string {
  const total = count(hits.reduce((n, h) => n + matches(h), 0), 'match', 'matches');
  if (limited) return `${total}. Stopped at ${count(hits.length, 'note', 'notes')}: add a word to narrow it.`;
  return `${total} in ${count(hits.length, 'note', 'notes')}${older ? `. ${OLDER}` : ''}`;
}

/** What to say when nothing matched. `skipped`: there are agent sessions and they were left out. */
export function nothingFound(query: Query, skipped: boolean, older = false): string {
  const words = query.terms.map((t) => `“${t}”`).join(' and ');
  return `No note contains ${words}.${skipped ? ' Agent sessions were not searched.' : ''}${older ? ` ${OLDER}` : ''}`;
}
