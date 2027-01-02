// The `suggestion` table.
import type { MailStore } from '../../store/db';
import { toStep, type Step } from './kinds';

export interface Saved {
  id: number;
  messageId: string;
  step: Step;
  /** What a look-up found, or the path of the note that was written. */
  result: string | null;
}

const toSaved = (r: Record<string, any>): Saved[] => {
  const step = toStep({ ...JSON.parse(r.args), kind: r.kind });
  return step ? [{ id: r.id, messageId: r.source_id, step, result: r.result }] : [];
};

export const stepsOf = (store: MailStore, messageId: string): Saved[] =>
  store.db.prepare('SELECT * FROM suggestion WHERE source_id = ? ORDER BY position').all(messageId).flatMap(toSaved);

export const stepById = (store: MailStore, id: number): Saved | null =>
  store.db.prepare('SELECT * FROM suggestion WHERE id = ?').all(id).flatMap(toSaved)[0] ?? null;

export function saveSteps(store: MailStore, messageId: string, steps: readonly Step[], now = Date.now()): void {
  if (!steps.length) return;
  store.transaction(() => {
    const add = store.db.prepare('INSERT INTO suggestion (source_id, position, kind, args, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING');
    steps.forEach(({ kind, ...args }, i) => add.run(messageId, i, kind, JSON.stringify(args), now));
  });
  store.changed();
}

export function setResult(store: MailStore, id: number, result: string | null): void {
  store.db.prepare('UPDATE suggestion SET result = ? WHERE id = ?').run(result, id);
  store.changed();
}
