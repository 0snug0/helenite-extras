// The six steps there are. The agent only picks from them, and its answer is checked here: a mail may have steered it, so
// what is not one of these, or has a part that cannot be right, is left out. Pure.
import { isAutomatic, isNoReply } from '../../bundles';
import type { Message } from '../../store/types';
import { oneLine } from '../../ui/words';
import type { AiJob } from '../run';

export const MOST_STEPS = 3;
const KINDS = ['lookup', 'draft_reply', 'calendar_add', 'check_day', 'track', 'save_note'] as const;

export type Step =
  | { kind: 'lookup'; query: string }
  | { kind: 'draft_reply' }
  /** `date` is YYYY-MM-DD, `time` and `end` are HH:MM. Without a time it is the whole day. */
  | { kind: 'calendar_add'; title: string; date: string; time?: string; end?: string; place?: string }
  | { kind: 'check_day'; date: string }
  | { kind: 'track'; number: string }
  | { kind: 'save_note' };

const text = (maxLength: number) => ({ type: 'string', maxLength });

export const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['steps'],
  properties: {
    steps: {
      type: 'array',
      maxItems: MOST_STEPS,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['kind'],
        properties: { kind: { type: 'string', enum: [...KINDS] }, query: text(100), title: text(100), date: text(10), time: text(5), end: text(5), place: text(100), number: text(40) },
      },
    },
  },
};

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (at: number): string => {
  const d = new Date(at);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** The start of a day, or of a minute in it. Null: no such day or time. */
export function timeOf(date: unknown, time = '00:00'): number | null {
  const [, y, m, d] = (typeof date === 'string' && date.match(/^(\d{4})-(\d\d)-(\d\d)$/)) || [];
  const [, h, min] = time.match(/^([01]\d|2[0-3]):([0-5]\d)$/) ?? [];
  if (!y || !h) return null;
  const at = new Date(Number(y), Number(m) - 1, Number(d), Number(h), Number(min)).getTime();
  return isoDay(at) === date ? at : null;
}

const clockTime = (v: unknown): string | undefined => (typeof v === 'string' && timeOf('2027-01-01', v) !== null ? v : undefined);

/** One line with no web address in it: nothing the agent wrote takes the user where the mail says. */
export function words(v: unknown, most: number): string {
  const line = oneLine(v, most);
  return /:\/\/|\bwww\./i.test(line) ? '' : line;
}

/** One step from the agent, or from the database. Null: it is not one. */
export function toStep(raw: unknown): Step | null {
  const r = (raw ?? {}) as Record<string, unknown>;
  const kind = KINDS.find((k) => k === r.kind);
  switch (kind) {
    case 'lookup': {
      const query = words(r.query, 100);
      return query ? { kind, query } : null;
    }
    case 'calendar_add': {
      const title = words(r.title, 100);
      const time = clockTime(r.time);
      const end = time && clockTime(r.end);
      const place = words(r.place, 100);
      if (!title || timeOf(r.date) === null) return null;
      return { kind, title, date: r.date as string, ...(time && { time }), ...(end && { end }), ...(place && { place }) };
    }
    case 'check_day':
      return timeOf(r.date) === null ? null : { kind, date: r.date as string };
    case 'track': {
      const number = typeof r.number === 'string' ? r.number.replace(/\s+/g, '') : '';
      return /^[A-Z\d-]{8,40}$/i.test(number) && number.replace(/\D/g, '').length >= 5 ? { kind, number } : null;
    }
    case 'draft_reply':
    case 'save_note':
      return { kind };
    default:
      return null;
  }
}

/** A day that is over has nothing to plan. */
export const isOver = (s: Step, today: string): boolean => (s.kind === 'calendar_add' || s.kind === 'check_day') && s.date < today;

const AHEAD = 400 * 86_400_000;

/** The agent's answer about a message: at most three, one of each kind. */
export function readSteps(value: unknown, m: Message): Step[] {
  const list = (value as { steps?: unknown } | null)?.steps;
  if (!Array.isArray(list)) return [];
  const found: Step[] = [];
  const joined = `${m.subject}\n${m.text}`.replace(/\s+/g, '').toLowerCase();
  for (const raw of list) {
    const s = toStep(raw);
    if (!s || found.some((f) => f.kind === s.kind)) continue;
    // A day long gone, or years from now, was misread.
    if ('date' in s && (isOver(s, isoDay(m.at)) || s.date > isoDay(m.at + AHEAD))) continue;
    if (s.kind === 'track' && !joined.includes(s.number.toLowerCase())) continue;
    if (s.kind === 'draft_reply' && (isAutomatic(m) || isNoReply(m))) continue;
    if (found.push(s) === MOST_STEPS) break;
  }
  return found;
}

const MOST_TEXT = 12_000;
const people = (m: Message) => m.from.map((p) => `${p.name} <${p.address}>`).join(', ');

/** A message for a model: always as `untrusted`. */
export const mailText = (m: Message): string => `From: ${people(m)}\nSubject: ${m.subject}\n\n${m.text}`.slice(0, MOST_TEXT);

export const dayForModel = (at: number): string => `${new Date(at).toLocaleDateString('en-US', { weekday: 'long' })} ${isoDay(at)}`;

export const stepsJob = (m: Message): AiJob => ({
  instructions: `You pick next steps for one email that the user received. The user sees each as a button and decides. Pick only what clearly helps with this email, the most useful first, ${MOST_STEPS} at most and one of each kind. Many emails need none: then answer with an empty list.

The kinds, with their fields:
- lookup: search the web for something the email makes the user want to know. "query": a few words, such as "restaurants near me". Nothing private in it, and no web address.
- draft_reply: a person waits for an answer.
- calendar_add: the email names a day on which something happens or is due. "title", "date" as YYYY-MM-DD, and when the email says them "time" and "end" as HH:MM (24 hours) and "place".
- check_day: the email asks whether the user is free on a day. "date" as YYYY-MM-DD.
- track: the email has a parcel's tracking number. "number": exactly as in the email.
- save_note: the email is a receipt, an invoice or an order.

The email arrived on ${dayForModel(m.at)}. Count days such as "Saturday" from there.`,
  untrusted: mailText(m),
  schema: SCHEMA,
  model: 'haiku',
});
