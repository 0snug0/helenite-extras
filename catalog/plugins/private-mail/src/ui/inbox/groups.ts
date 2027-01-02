// The inbox as groups of rows: Pinned, Today, Yesterday, This week, then months. Mail of one bundle in one group is one row.
import { bundleOf, type BundleRule } from '../../bundles';
import type { Message } from '../../store/types';
import { senderName, startOfDay } from '../words';

/** A message, or a bundle of two or more. */
export interface Item {
  /** Stays the same while the list changes, so an open bundle stays open. */
  key: string;
  bundle: string | null;
  /** Newest first. */
  messages: Message[];
}

export interface Group {
  title: string;
  items: Item[];
}

/** The title of the first group. */
export const PINNED = 'Pinned';

/** When a message counts as having come: a snoozed one comes back at the time it was snoozed to. */
export const cameAt = (m: Message): number => Math.max(m.at, m.snoozedUntil ?? 0);

export const inInbox = (m: Message, now: number): boolean => !m.spam && m.doneAt === null && (m.snoozedUntil ?? 0) <= now;

export function dayTitle(at: number, now: number): string {
  if (at >= startOfDay(now)) return 'Today';
  if (at >= startOfDay(now, -1)) return 'Yesterday';
  // Weeks start on Monday, as the snooze menu's does.
  if (at >= startOfDay(now, -((new Date(now).getDay() + 6) % 7))) return 'This week';
  const d = new Date(at);
  const year = d.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric';
  return d.toLocaleDateString(undefined, { month: 'long', year });
}

export interface GroupOptions {
  now: number;
  rules?: readonly BundleRule[];
  /** Commands always have their own row. */
  isCommand?: (id: string) => boolean;
  /** Search results: days only, with every message in a row of its own. */
  flat?: boolean;
}

export function groupMail(messages: readonly Message[], { now, rules, isCommand = () => false, flat = false }: GroupOptions): Group[] {
  const when = flat ? (m: Message) => m.at : cameAt;
  const groups = new Map<string, Map<string, Item>>();
  const sorted = [...messages].sort((a, b) => when(b) - when(a) || (a.id < b.id ? -1 : 1));
  if (!flat && sorted.some((m) => m.pinned)) groups.set(PINNED, new Map());
  for (const m of sorted) {
    const title = m.pinned && !flat ? PINNED : dayTitle(when(m), now);
    const items = groups.get(title) ?? new Map<string, Item>();
    groups.set(title, items);
    const bundle = flat || isCommand(m.id) ? null : bundleOf(m, rules);
    const key = bundle === null ? m.id : `${title}/${bundle}`;
    const item = items.get(key);
    if (item) item.messages.push(m);
    else items.set(key, { key, bundle, messages: [m] });
  }
  return [...groups].map(([title, items]) => ({ title, items: [...items.values()] }));
}

/** "Your receipt" after a name and a colon, but "NASA news" as it is. */
const lowerFirst = (s: string) => (/^\p{Lu}(?!\p{Lu})/u.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);

/** The second line of a bundle: what its mail says when that is two messages and there is room, else who wrote. */
export function bundleLine(messages: readonly Message[], narrow: boolean): string {
  if (messages.length === 2 && !narrow) return messages.map((m) => `${senderName(m)}: ${lowerFirst(m.subject || '(no subject)')}`).join(' · ');
  const names = [...new Set(messages.map(senderName))];
  const most = narrow ? 1 : 2;
  // One more name is as short as "and 1 more".
  if (names.length <= 2) return names.join(', ');
  return `${names.slice(0, most).join(', ')} and ${names.length - most} more`;
}
