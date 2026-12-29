// Where the messages come from: the session behind a box, or the sessions you started in the project.
import type { Message } from '../../search/src/transcript';
import { earlier, MOST, textOf, type Sent } from './messages';

/** A session note's properties. */
export type Properties = Record<string, unknown>;
/** Reads a session's conversation, up to where `enough` says so. */
export type Read = (transcript: unknown, enough?: (messages: Message[]) => boolean) => Promise<Message[]>;

/** Origins of a session you started, only not in this window. Any other is a ticket or an agent (Helenite's agent-bridge). */
const YOURS = ['cloud', 'phone'];
/** Session notes looked at for the New session box: some have no conversation, or none of your words. */
const LOOKED_AT = 100;

const mine = (messages: readonly Message[]): Sent[] => messages.filter((m) => m.who === 'you' && textOf(m.text));

export async function inSession(id: string, notes: readonly Properties[], read: Read): Promise<Sent[]> {
  const note = notes.find((n) => n.session_id === id);
  return note ? mine(await read(note.transcript_path)) : [];
}

const started = (n: Properties): boolean =>
  n.helenite === 'session' && typeof n.transcript_path === 'string' && !n.agent && (!n.origin || YOURS.includes(String(n.origin)));

const created = (n: Properties): number => Date.parse(String(n.created)) || 0;

/** The first message of each of the last sessions you started. */
export async function firstOfSessions(notes: readonly Properties[], read: Read): Promise<Sent[]> {
  const last = notes.filter(started).sort((a, b) => created(b) - created(a)).slice(0, LOOKED_AT);
  const found: Sent[] = [];
  for (let i = 0; i < last.length && earlier(found).length < MOST; i += MOST) {
    const first = await Promise.all(last.slice(i, i + MOST).map(async (n) => mine(await read(n.transcript_path, (m) => mine(m).length > 0))[0]));
    found.push(...first.filter((m) => !!m));
  }
  return found;
}
