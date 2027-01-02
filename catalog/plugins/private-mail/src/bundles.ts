// Which bundle a message folds into, and what counts as unread. Pure, and worked out each time, so a new rule also sorts the
// mail that is already here.
import type { MailStore } from './store/db';
import type { Message, Person } from './store/types';

export const PURCHASES = 'Purchases';
export const NEWSLETTERS = 'Newsletters';
export const UPDATES = 'Updates';

const ICONS: Record<string, string> = { [PURCHASES]: 'shopping-bag', [NEWSLETTERS]: 'newspaper', [UPDATES]: 'bell' };
export const bundleIcon = (bundle: string): string => ICONS[bundle] ?? 'layers';

/** One of the user's own rules. Null: does not matter. A rule with nothing but nulls fits nothing. */
export interface BundleRule {
  bundle: string;
  /** Part of the sender's name or address, or a whole address with `*`, such as `*@shop.example`. */
  from: string | null;
  /** Part of the subject, or the whole subject with `*`. */
  subject: string | null;
  /** The Helenite address it came to, whole or only its alias: `shop`. */
  sentTo: string | null;
  list: boolean | null;
}

export function bundleRules(store: MailStore): BundleRule[] {
  const rows = store.db.prepare('SELECT bundle, from_like, subject_like, sent_to, list FROM bundle_rule ORDER BY position, id').all() as Record<string, any>[];
  return rows.map((r) => ({ bundle: r.bundle, from: r.from_like, subject: r.subject_like, sentTo: r.sent_to, list: r.list === null ? null : !!r.list }));
}

/** Saves the whole list, in the order the rules are tried. */
export function saveBundleRules(store: MailStore, rules: readonly BundleRule[]): void {
  store.transaction(() => {
    store.db.exec('DELETE FROM bundle_rule');
    const add = store.db.prepare('INSERT INTO bundle_rule (position, bundle, from_like, subject_like, sent_to, list) VALUES (?, ?, ?, ?, ?, ?)');
    rules.forEach((r, i) => add.run(i, r.bundle, r.from, r.subject, r.sentTo, r.list === null ? null : Number(r.list)));
  });
  store.changed();
}

/** Whether `pattern` is in one of the values; with a `*` it must fit a whole value. Without regard to case. */
function like(pattern: string, values: string[]): boolean {
  const p = pattern.trim().toLowerCase();
  const all = values.map((v) => v.toLowerCase());
  if (!p.includes('*')) return all.some((v) => v.includes(p));
  const parts = p.split('*');
  return all.some((v) => {
    const first = parts[0]!;
    const last = parts.at(-1)!;
    if (v.length < first.length + last.length || !v.startsWith(first) || !v.endsWith(last)) return false;
    let at = first.length;
    for (const part of parts.slice(1, -1)) {
      const found = v.indexOf(part, at);
      if (found < 0) return false;
      at = found + part.length;
    }
    return at <= v.length - last.length;
  });
}

const sender = (m: Message): string[] => m.from.flatMap((p) => [p.name, p.address]).filter(Boolean);

function fits(rule: BundleRule, m: Message): boolean {
  if (rule.from === null && rule.subject === null && rule.sentTo === null && rule.list === null) return false;
  const to = rule.sentTo?.trim().toLowerCase();
  const address = m.sentTo.toLowerCase();
  return (
    (rule.from === null || like(rule.from, sender(m))) &&
    (rule.subject === null || like(rule.subject, [m.subject])) &&
    (to === undefined || address === to || (!to.includes('@') && address.startsWith(`${to}.`))) &&
    (rule.list === null || rule.list === m.list)
  );
}

const PURCHASE = /\b(receipts?|orders?|invoices?|shipped|deliver(?:y|ies)|tracking)\b/i;
const NO_REPLY = /^(?:no|do-?not|donot)[-_.]?reply\b/i;

/** Sent by a program. An `Auto-Submitted` of "no" says a person did; a comment, or a parameter after it, does not matter. */
export const isAutomatic = (m: Message): boolean => m.autoSubmitted.some((v) => v.replace(/\([^()]*\)/g, '').replace(/[;(].*$/s, '').trim().toLowerCase() !== 'no');

export const isNoReply = (m: Message): boolean => m.from.some((p: Person) => NO_REPLY.test(p.address));

/** The bundle of a message: the first that fits. Null: it has a row of its own, as people do. Never ask it about a command. */
export function bundleOf(m: Message, rules: readonly BundleRule[] = []): string | null {
  const own = m.bundle ?? rules.find((r) => fits(r, m))?.bundle;
  if (own) return own;
  if ([m.subject, ...sender(m)].some((v) => PURCHASE.test(v))) return PURCHASES;
  if (m.list) return NEWSLETTERS;
  if (isAutomatic(m) || isNoReply(m)) return UPDATES;
  return null;
}

/** Unread: not opened, not done, not spam and not a command. */
export const isUnread = (m: Message, isCommand: boolean): boolean => m.openedAt === null && m.doneAt === null && !m.spam && !isCommand;
