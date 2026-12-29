// Which of the messages you sent the list shows, and what a row says. Pure.

export interface Sent {
  /** When, as an ISO date. */
  at: string;
  text: string;
}

export const MOST = 20;

/** `/review the branch`, and not a path such as `/Users/me/notes.md`. */
const COMMAND = /^\/[\w:-]+(?:\s|$)/;
/** A picture's place in a message: in the box, and in what Claude Code keeps. The picture itself does not come back. */
const PICTURE = /!\[[^\]]*\]\(file:\/\/[^)\s]+\)|\[Image #\d+\]/g;

/** The text of a message, without its pictures; empty when nothing of it can be sent again. */
export function textOf(message: string): string {
  const text = message.replace(PICTURE, '').trim();
  return COMMAND.test(text) ? '' : text;
}

/** One line of it. */
export const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** What the pointer shows of it: all of it, unless that would cover the window. */
export function hoverText(text: string): string {
  const lines = text.split('\n').filter((line) => line.trim());
  const short = lines.slice(0, 10).join('\n').slice(0, 500).trimEnd();
  return short.length < lines.join('\n').trimEnd().length ? `${short}…` : short;
}

/** The last messages, oldest first, each text once at the last time it was sent. */
export function earlier(messages: readonly Sent[]): Sent[] {
  const last = new Map<string, Sent>();
  for (const { at, text } of messages) {
    const sent = { at, text: textOf(text) };
    // Claude Code can keep a message with other spaces than you typed.
    const key = oneLine(sent.text);
    if (key && !(last.get(key)?.at! > at)) last.set(key, sent);
  }
  return [...last.values()].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)).slice(-MOST);
}

/** "11:15" today, "Yesterday", else "12 Dec", in the user's own way of writing them; the year only when it is another one. */
export function when(at: string, now = new Date(), locale?: string): string {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return '';
  if (date.toDateString() === now.toDateString()) return date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  if (date.toDateString() === new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toDateString()) return 'Yesterday';
  const year = date.getFullYear() === now.getFullYear() ? undefined : 'numeric';
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year });
}
