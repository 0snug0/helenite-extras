// The mail on this Mac: one SQLite file. helenite.app deletes its copy once a message is in here, so a write that returns is
// on the disk (`synchronous = FULL`, and `fullfsync`, since macOS otherwise leaves it in the drive's cache).
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { MIGRATIONS } from './schema';
import type { CheckStatus, Message, Parsed, Waiting } from './types';

// Not a plain import: Helenite's plugin loader takes "node:" off a module's name, and this one has no name without it.
const sqlite = () => process.getBuiltinModule('node:sqlite');

/** Every column but `raw`, which can be megabytes. */
const COLUMNS = `id, sent_to, envelope_from, at, size, auth, message_id, in_reply_to, refs, auto_submitted, from_all, to_all, cc_all,
  date, subject, text, list, unreadable, spam, unforwarded, bundle, thread_id, pinned, snoozed_until, done_at, opened_at`;

type Row = Record<string, any>;

const toMessage = (r: Row): Message => ({
  id: r.id,
  sentTo: r.sent_to,
  envelopeFrom: r.envelope_from,
  at: r.at,
  size: r.size,
  auth: JSON.parse(r.auth),
  messageId: r.message_id,
  inReplyTo: r.in_reply_to,
  references: JSON.parse(r.refs),
  autoSubmitted: JSON.parse(r.auto_submitted),
  from: JSON.parse(r.from_all),
  to: JSON.parse(r.to_all),
  cc: JSON.parse(r.cc_all),
  date: r.date,
  subject: r.subject,
  text: r.text,
  list: !!r.list,
  unreadable: !!r.unreadable,
  spam: !!r.spam,
  unforwarded: !!r.unforwarded,
  bundle: r.bundle,
  threadId: r.thread_id,
  pinned: !!r.pinned,
  snoozedUntil: r.snoozed_until,
  doneAt: r.done_at,
  openedAt: r.opened_at,
});

export class MailStore {
  /** For the parts that own a table. Call `changed()` after writing with it. */
  readonly db: DatabaseSync;

  constructor(file: string, readonly changed: () => void = () => {}) {
    this.db = new (sqlite().DatabaseSync)(file);
    try {
      this.db.exec('PRAGMA busy_timeout = 5000; PRAGMA synchronous = FULL; PRAGMA fullfsync = ON; PRAGMA foreign_keys = ON;');
      this.migrate();
    } catch (e) {
      this.db.close();
      throw e;
    }
  }

  private version(): number {
    return (this.db.prepare('PRAGMA user_version').get() as Row).user_version;
  }

  private migrate(): void {
    if (this.version() === MIGRATIONS.length) return;
    // The version is read again inside the transaction: another window may be doing the same.
    this.transaction(() => {
      const from = this.version();
      if (from > MIGRATIONS.length) throw new Error('This mail was saved by a newer version of Private Mail. Update the plugin to read it.');
      for (const sql of MIGRATIONS.slice(from)) this.db.exec(sql);
      this.db.exec(`PRAGMA user_version = ${MIGRATIONS.length}`);
    });
  }

  /** All of `work` or none of it. Not inside another one. */
  transaction<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      this.db.exec('COMMIT');
      return result;
    } catch (e) {
      if (this.db.isTransaction) this.db.exec('ROLLBACK');
      throw e;
    }
  }

  close(): void {
    if (this.db.isOpen) this.db.close();
  }

  has(id: string): boolean {
    return !!this.db.prepare('SELECT 1 FROM message WHERE id = ?').get(id);
  }

  /** Saves a message. When it returns, the message is on the disk. False: it was there already, and is left as it is. */
  add(mail: Waiting, parsed: Parsed, raw: Uint8Array): boolean {
    const values: Record<string, SQLInputValue> = {
      id: mail.id,
      sent_to: mail.to,
      envelope_from: mail.from,
      at: mail.at,
      size: mail.size,
      auth: JSON.stringify(mail.auth),
      message_id: parsed.messageId,
      in_reply_to: parsed.inReplyTo,
      refs: JSON.stringify(parsed.references),
      auto_submitted: JSON.stringify(parsed.autoSubmitted),
      from_all: JSON.stringify(parsed.from),
      to_all: JSON.stringify(parsed.to),
      cc_all: JSON.stringify(parsed.cc),
      date: parsed.date,
      subject: parsed.subject,
      text: parsed.text,
      raw,
      list: Number(parsed.list),
      unreadable: Number(parsed.unreadable),
      spam: Number(!!mail.spam),
      unforwarded: Number(!!mail.unforwarded),
      thread_id: this.threadFor(parsed) ?? mail.id,
    };
    const names = Object.keys(values);
    const { changes } = this.db
      .prepare(`INSERT INTO message (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')}) ON CONFLICT (id) DO NOTHING`)
      .run(...Object.values(values));
    if (changes) this.changed();
    return !!changes;
  }

  /** The thread a reply belongs to: that of the message or answer it names, else of the newest one in References. */
  private threadFor(parsed: Parsed): string | null {
    const find = this.db.prepare(`SELECT thread_id FROM answer WHERE message_id = ?1 UNION ALL SELECT thread_id FROM message WHERE message_id = ?1 LIMIT 1`);
    // A reply names its message among the last ones. The limit keeps a made-up list of thousands from holding up the app.
    for (const id of [parsed.inReplyTo, ...parsed.references.slice(-50).reverse()]) {
      const row = id ? (find.get(id) as Row | undefined) : undefined;
      if (row) return row.thread_id;
    }
    return null;
  }

  get(id: string): Message | null {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM message WHERE id = ?`).get(id);
    return row ? toMessage(row) : null;
  }

  /** The message as it arrived. */
  raw(id: string): Uint8Array | null {
    return ((this.db.prepare('SELECT raw FROM message WHERE id = ?').get(id) as Row | undefined)?.raw as Uint8Array) ?? null;
  }

  /** Newest first. Without a filter: everything, also spam, done and snoozed mail. */
  list(filter: { spam?: boolean; done?: boolean } = {}): Message[] {
    const where = ['1'];
    if (filter.spam !== undefined) where.push(`spam = ${Number(filter.spam)}`);
    if (filter.done !== undefined) where.push(`done_at IS ${filter.done ? 'NOT ' : ''}NULL`);
    return this.db.prepare(`SELECT ${COLUMNS} FROM message WHERE ${where.join(' AND ')} ORDER BY at DESC, id`).all().map(toMessage);
  }

  /**
   * The newest messages that hold every word of `query` in their sender, subject, text or addresses, done and snoozed mail
   * too. Spam has a list of its own.
   */
  search(query: string, most = 200): Message[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const found: Message[] = [];
    if (!words.length) return found;
    // Read one by one, so a large mailbox is never all in memory, and SQLite knows no upper case but that of A to Z.
    for (const row of this.db.prepare(`SELECT ${COLUMNS} FROM message WHERE spam = 0 ORDER BY at DESC, id`).iterate()) {
      const m = toMessage(row);
      const people = [...m.from, ...m.to, ...m.cc].flatMap((p) => [p.name, p.address]);
      const all = [m.subject, m.sentTo, ...people, m.text].join('\n').toLowerCase();
      if (words.every((w) => all.includes(w)) && found.push(m) === most) break;
    }
    return found;
  }

  /** The messages that are commands, with how each went. */
  commands(): Map<string, { kind: string; state: string; reason: string | null }> {
    const rows = this.db.prepare('SELECT id, kind, state, reason FROM command').all() as Row[];
    return new Map(rows.map((r) => [r.id, { kind: r.kind, state: r.state, reason: r.reason }]));
  }

  hasMail(): boolean {
    return !!this.db.prepare('SELECT 1 FROM message WHERE spam = 0 LIMIT 1').get();
  }

  /** The messages of a thread, oldest first. */
  thread(threadId: string): Message[] {
    return this.db.prepare(`SELECT ${COLUMNS} FROM message WHERE thread_id = ? ORDER BY at, id`).all(threadId).map(toMessage);
  }

  setPinned(ids: string[], pinned: boolean): void {
    this.mark(ids, 'pinned = ?', Number(pinned));
  }

  /** Hides messages until a time; null brings them back. */
  snooze(ids: string[], until: number | null): void {
    this.mark(ids, 'snoozed_until = ?', until);
  }

  setDone(ids: string[], done: boolean, now = Date.now()): void {
    this.mark(ids, 'done_at = ?', done ? now : null);
  }

  /** Keeps the first time it was opened. */
  setOpened(ids: string[], now = Date.now()): void {
    this.mark(ids, 'opened_at = coalesce(opened_at, ?)', now);
  }

  setBundle(ids: string[], bundle: string | null): void {
    this.mark(ids, 'bundle = ?', bundle);
  }

  private mark(ids: string[], set: string, value: SQLInputValue): void {
    if (!ids.length) return;
    this.transaction(() => {
      const update = this.db.prepare(`UPDATE message SET ${set} WHERE id = ?`);
      for (const id of ids) update.run(value, id);
    });
    this.changed();
  }

  meta(key: string): string | null {
    return ((this.db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as Row | undefined)?.value as string) ?? null;
  }

  setMeta(key: string, value: string): void {
    this.db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(key, value);
  }

  status(): CheckStatus {
    const saved = this.meta('check');
    return saved ? (JSON.parse(saved) as CheckStatus) : { state: 'never', message: '', checkedAt: null };
  }

  setStatus(status: CheckStatus): void {
    this.setMeta('check', JSON.stringify(status));
    this.changed();
  }
}
