// Messages being written, in the store. What can be opened by id:
// - `new`: the one new message being written.
// - `reply:<message id>`, `forward:<message id>`: one each per message. Nothing is saved until something is typed.
// - `out:<key>`: one that was sent, or that is a draft in Gmail.
import PostalMime from 'postal-mime';
import type { MailStore } from '../store/db';
import { forwarded, subjectWith } from './text';

export type DraftKind = 'new' | 'reply' | 'forward';

export interface Draft {
  id: string;
  key: string;
  kind: DraftKind;
  sourceId: string | null;
  to: string;
  subject: string;
  text: string;
  /** `gmail`: a draft in the user's Gmail, which they send there. */
  state: 'draft' | 'gmail' | 'sent';
  webUrl: string | null;
  updatedAt: number;
}

export const NEW = 'new';
export const replyId = (messageId: string): string => `reply:${messageId}`;
export const forwardId = (messageId: string): string => `forward:${messageId}`;

type Row = Record<string, any>;
const toDraft = (r: Row): Draft => ({
  id: r.id, key: r.key, kind: r.kind, sourceId: r.source_id, to: r.to_line, subject: r.subject, text: r.text, state: r.state, webUrl: r.web_url, updatedAt: r.updated_at,
});

export function savedDraft(store: MailStore, id: string): Draft | null {
  const row = store.db.prepare('SELECT * FROM draft WHERE id = ?').get(id);
  return row ? toDraft(row) : null;
}

/** What was written about a message, oldest first: drafts, and what was sent. */
export function draftsOf(store: MailStore, messageId: string): Draft[] {
  return store.db.prepare('SELECT * FROM draft WHERE source_id = ? ORDER BY updated_at, id').all(messageId).map(toDraft);
}

export function saveDraft(store: MailStore, d: Draft, now = Date.now()): void {
  store.db
    .prepare(
      `INSERT INTO draft (id, key, kind, source_id, to_line, subject, text, state, web_url, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET key = excluded.key, to_line = excluded.to_line, subject = excluded.subject, text = excluded.text,
         state = excluded.state, web_url = excluded.web_url, updated_at = excluded.updated_at`,
    )
    .run(d.id, d.key, d.kind, d.sourceId, d.to, d.subject, d.text, d.state, d.webUrl, now);
  store.changed();
}

export function removeDraft(store: MailStore, id: string): void {
  if (store.db.prepare('DELETE FROM draft WHERE id = ?').run(id).changes) store.changed();
}

/** A draft that went out gets an id of its own, so the message can be answered once more. */
export function finishDraft(store: MailStore, d: Draft, state: 'gmail' | 'sent', webUrl: string | null = null, now = Date.now()): Draft {
  const out: Draft = { ...d, id: `out:${d.key}`, state, webUrl, updatedAt: now };
  store.db.prepare('UPDATE draft SET id = ?, state = ?, web_url = ?, updated_at = ? WHERE id = ?').run(out.id, state, webUrl, now, d.id);
  store.changed();
  return out;
}

/** Where an answer goes: the message's Reply-To, else its sender. */
async function answerTo(store: MailStore, messageId: string): Promise<string> {
  const m = store.get(messageId);
  if (!m) return '';
  const named = await PostalMime.parse(store.raw(messageId) ?? new Uint8Array()).then((mail) => mail.replyTo ?? [], () => []);
  const addresses = named.flatMap((a) => (a.group ? a.group : [a])).map((a) => a.address).filter(Boolean);
  return (addresses.length ? addresses : m.from.map((p) => p.address).filter(Boolean)).join(', ');
}

/** The message as it is before anything is typed. Null: no such thing. */
export async function freshDraft(store: MailStore, id: string): Promise<Draft | null> {
  const blank = { id, key: crypto.randomUUID(), to: '', subject: '', text: '', state: 'draft' as const, webUrl: null, updatedAt: 0 };
  if (id === NEW) return { ...blank, kind: 'new', sourceId: null };
  const [, kind, sourceId] = id.match(/^(reply|forward):(.+)$/s) ?? [];
  const m = sourceId ? store.get(sourceId) : null;
  if (!m) return null;
  if (kind === 'forward') return { ...blank, kind, sourceId: m.id, subject: subjectWith('Fwd', m.subject), text: forwarded(m) };
  return { ...blank, kind: 'reply', sourceId: m.id, to: await answerTo(store, m.id), subject: subjectWith('Re', m.subject) };
}

/** Whether anything was typed. */
export const sameText = (a: Draft, b: Draft): boolean => a.to === b.to && a.subject === b.subject && a.text === b.text;

/**
 * Saves a reply with a text, for a suggestion, and gives the id to open: `go({ screen: 'compose', id })`. A reply that was
 * being written already keeps its text, under the new one.
 */
export async function startReply(store: MailStore, messageId: string, text: string): Promise<string | null> {
  const id = replyId(messageId);
  const draft = savedDraft(store, id) ?? (await freshDraft(store, id));
  if (!draft) return null;
  const before = draft.text.trim();
  saveDraft(store, { ...draft, text: before && before !== text.trim() ? `${text.trim()}\n\n${draft.text}` : text });
  return id;
}
