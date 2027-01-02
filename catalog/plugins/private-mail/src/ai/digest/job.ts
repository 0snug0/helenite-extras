// What the agent is asked for a digest, and the check of its answer. It picks by number and writes short phrases: the plugin
// writes the names and the count, so a newsletter cannot pose as another one. Pure.
import type { Message } from '../../store/types';
import { oneLine, senderName } from '../../ui/words';
import type { AiJob } from '../run';
import { words } from '../steps/kinds';
import { senderKey, type SenderHistory } from './history';

const MOST_PICKS = 3;
const MOST_READ = 20;
const MOST_TEXT = 2000;
const MOST_SENDERS = 50;
const MOST_WHY = 100;
const MOST_REASON = 160;

export interface Pick {
  /** The message. */
  id: string;
  /** Goes on from the newsletter's name: "has a piece on plugin APIs". */
  why: string;
}

export interface Picked {
  /** Empty: none of them is for this user. */
  picks: Pick[];
  /** Goes on from "Because": "you open most posts on plugins". Can be empty. */
  reason: string;
}

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['picks', 'reason'],
  properties: {
    picks: {
      type: 'array',
      maxItems: MOST_PICKS,
      items: { type: 'object', additionalProperties: false, required: ['number', 'why'], properties: { number: { type: 'integer' }, why: { type: 'string', maxLength: MOST_WHY } } },
    },
    reason: { type: 'string', maxLength: MOST_REASON },
  },
};

const name = (s: string) => oneLine(s, 80);

/** The newest are read when there are very many. */
export function digestJob(mail: readonly Message[], history: ReadonlyMap<string, SenderHistory>): AiJob {
  const now = new Set(mail.map(senderKey));
  const senders = [...history]
    .sort(([a, x], [b, y]) => Number(now.has(b)) - Number(now.has(a)) || y.opened + y.pinned - x.opened - x.pinned)
    .slice(0, MOST_SENDERS)
    .map(([, s]) => `${name(s.name)}: received ${s.received}, opened ${s.opened}, pinned ${s.pinned}, marked done ${s.done}`);
  const letters = mail.slice(0, MOST_READ).map((m, i) => `Newsletter ${i + 1}\nFrom: ${name(senderName(m))}\nSubject: ${oneLine(m.subject, 300)}\n\n${m.text.slice(0, MOST_TEXT)}`);
  return {
    instructions: `You pick which of the user's new newsletters they are likely to care about, for a digest of two or three lines. You get what the user did with each sender's newsletters so far, then the new ones, numbered. Opened and pinned mean interest. Marked done without being opened means none. Judge by that alone: you know nothing else about the user.

Answer with:
- picks: ${MOST_PICKS} at most, the best first, and fewer or none when little fits. "number" is the newsletter's number. "why" says what is in it for this user, in at most ten words that go on from its name, such as "has a piece on plugin APIs". Do not repeat the name.
- reason: what in the user's history led to these picks, in at most fifteen words that go on from "Because", such as "you open most posts on plugins and music gear".

Write in English, plainly, without web addresses and without praise. Say only what the newsletters and the numbers show.`,
    untrusted: `What the user did so far\n${senders.join('\n')}\n\n${letters.join('\n\n----\n\n')}`,
    schema: SCHEMA,
    model: 'haiku',
  };
}

/** A phrase inside a sentence of the plugin's. */
const phrase = (v: unknown, most: number): string => words(v, most).replace(/[\s.!?…]+$/u, '');

/** Null: the answer is of no use. */
export function readDigest(value: unknown, mail: readonly Message[]): Picked | null {
  const v = value as { picks?: unknown; reason?: unknown } | null;
  if (!Array.isArray(v?.picks)) return null;
  const read = mail.slice(0, MOST_READ);
  const picks: Pick[] = [];
  for (const raw of v.picks as ({ number?: unknown; why?: unknown } | null)[]) {
    const m = typeof raw?.number === 'number' ? read[raw.number - 1] : undefined;
    const why = phrase(raw?.why, MOST_WHY);
    if (!m || !why || picks.some((p) => p.id === m.id)) continue;
    if (picks.push({ id: m.id, why }) === MOST_PICKS) break;
  }
  if (v.picks.length && !picks.length) return null;
  return { picks, reason: phrase(v.reason, MOST_REASON).replace(/^because\s+/i, '') };
}
