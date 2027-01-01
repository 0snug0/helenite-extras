// What the later parts would have saved for the samples: marks, a command with its answer, suggestions and a digest.
// The JSON in `args` and `picks` is a guess until HELENITEEX-230 and HELENITEEX-231 settle it: change it with them.
import type { MailStore } from '../../../src/store/db';

const STEPS: [source: string, kind: string, args: object][] = [
  ['maya', 'lookup', { label: 'Look up restaurants near me', query: 'restaurants near me' }],
  ['maya', 'check_day', { label: 'Check my Saturday', day: 'Saturday' }],
  ['maya', 'draft_reply', { label: 'Draft a reply' }],
  ['bike', 'track', { label: 'Track the package', number: '3SABC0123456789' }],
  ['bandcamp', 'save_note', { label: 'Save the receipt' }],
];

export function fillTables(store: MailStore): void {
  const now = Date.now();
  store.transaction(() => {
    const { db } = store;
    if (db.prepare('SELECT 1 FROM command').get()) return;
    db.prepare("UPDATE message SET pinned = 1 WHERE id = 'sample-library'").run();
    db.prepare("INSERT INTO command (id, message_id, kind, state, ticket_id, at) VALUES ('sample-command', '<command@sample.example>', 'ticket', 'done', 'DEMO-12', ?)").run(now);
    db.prepare(
      `INSERT INTO answer (thread_id, command_id, from_address, subject, text, message_id, state, at)
       VALUES ('sample-command', 'sample-command', 'lugo@helenite.app', 'Re: ticket: fix the login page', 'Created DEMO-12: Fix the login page.', '<answer@helenite.app>', 'sent', ?)`,
    ).run(now);
    const step = db.prepare('INSERT INTO suggestion (source_id, position, kind, args, at) VALUES (?, ?, ?, ?, ?)');
    STEPS.forEach(([source, kind, args], i) => step.run(`sample-${source}`, i, kind, JSON.stringify(args), now));
    const picks = [
      { id: 'sample-weekly-build', why: 'has a piece on plugin APIs' },
      { id: 'sample-synth-digest', why: 'reviews a small sampler' },
    ];
    const covers = ['weekly-build', 'synth-digest', 'city-weekly', 'garden-notes', 'deal-letter'].map((id) => `sample-${id}`);
    db.prepare('INSERT INTO digest (at, picks, reason, covers) VALUES (?, ?, ?, ?)').run(now, JSON.stringify(picks), 'Because you open most posts on plugins and music gear.', JSON.stringify(covers));
  });
  store.changed();
}
