// What the later parts would have saved for the samples: marks, a command with its answer, messages written, suggestions and a digest.
// The JSON in `picks` is a guess until HELENITEEX-231 settles it: change it with that.
import { isoDay, type Step } from '../../../src/ai/steps/kinds';
import type { MailStore } from '../../../src/store/db';
import { startOfDay } from '../../../src/ui/words';

/** What was written: one draft in Gmail, and one that was sent. */
const WRITTEN: [id: string, kind: string, source: string, to: string, subject: string, text: string, state: string, url: string | null][] = [
  ['bike', 'reply', 'bike', 'orders@bikes.example', 'Re: Your order', 'Can it come on Friday instead?', 'gmail', 'https://mail.google.com/mail/#drafts'],
  ['bandcamp', 'forward', 'bandcamp', 'a-long-address-for-the-bookkeeping@accounting.example, maya@example.com', 'Fwd: Your receipt', 'For the books.', 'sent', null],
];

const COMMANDS: [id: string, kind: string, state: string, reason: string | null, ticket: string | null][] = [
  ['command', 'ticket', 'done', null, 'DEMO-12'],
  ['command-reply', 'reply', 'done', null, null],
  ['ask-unsent', 'ask', 'done', null, null],
  ['ask-running', 'ask', 'running', null, null],
  ['ask-stopped', 'ask', 'failed', 'Stopped before it finished', null],
];

const ANSWERS: [command: string, text: string, messageId: string | null, state: string, reason: string | null][] = [
  ['command', 'Created DEMO-12.', '<answer@helenite.app>', 'sent', null],
  ['command-reply', 'In src/login/form.ts, line 42. The click handler is only added for a mouse.', '<answer-2@helenite.app>', 'sent', null],
  ['ask-unsent', `Three things are left:\n\n${['Print the minutes of the last meeting', 'Ask the city about the fence', `Read https://residents-association.example/${'plans-'.repeat(20)}`].map((t) => `- ${t}`).join('\n')}\n\nNobody said they would bring the plans.`, null, 'failed', 'You can send 50 messages a day. Try again tomorrow (UTC).'],
];

/** The day `days` from now, and the next Saturday after today. */
const day = (days: number) => isoDay(startOfDay(Date.now(), days));
const SATURDAY = ((5 - new Date().getDay() + 7) % 7) + 1;

const STEPS: [source: string, step: Step][] = [
  ['library', { kind: 'calendar_add', title: 'Pick up The Left Hand of Darkness', date: day(3), time: '18:00', place: 'Main Street desk' }],
  ['maya', { kind: 'lookup', query: 'restaurants near me' }],
  ['maya', { kind: 'check_day', date: day(SATURDAY) }],
  ['maya', { kind: 'draft_reply' }],
  ['bike', { kind: 'track', number: '3SABC0123456789' }],
  ['bandcamp', { kind: 'save_note' }],
  ['long', { kind: 'lookup', query: 'rules for a shared garden, a bicycle shed and the front door of a residents association' }],
  ['long', { kind: 'draft_reply' }],
];

export function fillTables(store: MailStore): void {
  const now = Date.now();
  store.transaction(() => {
    const { db } = store;
    if (db.prepare('SELECT 1 FROM command').get()) return;
    db.prepare("UPDATE message SET pinned = 1 WHERE id = 'sample-library'").run();
    const command = db.prepare('INSERT INTO command (id, message_id, kind, state, reason, ticket_id, at) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const [id, kind, state, reason, ticket] of COMMANDS) command.run(`sample-${id}`, `<${id}@sample.example>`, kind, state, reason, ticket, now);
    const answer = db.prepare(
      `INSERT INTO answer (thread_id, command_id, from_address, subject, text, message_id, state, reason, at)
       SELECT thread_id, id, sent_to, 'Re: ' || subject, ?, ?, ?, ?, at + 60000 FROM message WHERE id = ?`,
    );
    for (const [id, text, messageId, state, reason] of ANSWERS) answer.run(text, messageId, state, reason, `sample-${id}`);
    const step = db.prepare('INSERT INTO suggestion (source_id, position, kind, args, at) VALUES (?, ?, ?, ?, ?)');
    STEPS.forEach(([source, { kind, ...args }], i) => step.run(`sample-${source}`, i, kind, JSON.stringify(args), now));
    const written = db.prepare('INSERT INTO draft (id, key, kind, source_id, to_line, subject, text, state, web_url, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const [key, kind, source, ...rest] of WRITTEN) written.run(`out:sample-${key}`, `sample-${key}`, kind, `sample-${source}`, ...rest, now);
    const picks = [
      { id: 'sample-weekly-build', why: 'has a piece on plugin APIs' },
      { id: 'sample-synth-digest', why: 'reviews a small sampler' },
    ];
    const covers = ['weekly-build', 'synth-digest', 'city-weekly', 'garden-notes', 'deal-letter'].map((id) => `sample-${id}`);
    db.prepare('INSERT INTO digest (at, picks, reason, covers) VALUES (?, ?, ?, ?)').run(now, JSON.stringify(picks), 'Because you open most posts on plugins and music gear.', JSON.stringify(covers));
  });
  store.changed();
}
