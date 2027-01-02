// What the user did with newsletters here: the only thing the digest is picked from.
import { bundleOf, bundleRules, NEWSLETTERS } from '../../bundles';
import type { MailStore } from '../../store/db';
import type { Message } from '../../store/types';
import { groupMail, inInbox, PINNED } from '../../ui/inbox/groups';
import { senderName } from '../../ui/words';

export interface SenderHistory {
  name: string;
  received: number;
  opened: number;
  pinned: number;
  done: number;
}

export const senderKey = (m: Message): string => (m.from[0]?.address || senderName(m)).toLowerCase();

/** Per sender of newsletters, by address. Empty: the user never opened, pinned or marked one done. */
export function historyOf(store: MailStore): Map<string, SenderHistory> {
  const rules = bundleRules(store);
  const commands = store.commands();
  const senders = new Map<string, SenderHistory>();
  let any = false;
  // Newest first, so a sender has its latest name.
  for (const m of store.list({ spam: false })) {
    if (commands.has(m.id) || bundleOf(m, rules) !== NEWSLETTERS) continue;
    const s = senders.get(senderKey(m)) ?? { name: senderName(m), received: 0, opened: 0, pinned: 0, done: 0 };
    senders.set(senderKey(m), s);
    s.received++;
    if (m.openedAt !== null) s.opened++;
    if (m.pinned) s.pinned++;
    if (m.doneAt !== null) s.done++;
    any ||= m.openedAt !== null || m.pinned || m.doneAt !== null;
  }
  return any ? senders : new Map();
}

/** The newsletters of the newest day that has some, as the list shows them. Pinned ones stand apart. */
export function newestNewsletters(store: MailStore, now: number): Message[] {
  const commands = store.commands();
  const mail = store.list({ spam: false, done: false }).filter((m) => inInbox(m, now));
  const groups = groupMail(mail, { now, rules: bundleRules(store), isCommand: (id) => commands.has(id) });
  return groups.filter((g) => g.title !== PINNED).flatMap((g) => g.items).find((i) => i.bundle === NEWSLETTERS)?.messages ?? [];
}
