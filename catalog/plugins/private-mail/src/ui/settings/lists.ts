// The Spam and Commands lists, behind the filters button.
import { ui } from 'helenite';
import type { ScreenContext, ScreenHandle } from '../../screen';
import type { MailStore } from '../../store/db';
import type { Message } from '../../store/types';
import { commandLook } from '../inbox/rows';
import { dayAndTime, senderName, subjectOf } from '../words';

interface Row {
  message: Message;
  icon?: string;
  title: string;
  sub: string;
}

function drawList(el: HTMLElement, ctx: ScreenContext, empty: string, rowsOf: (store: MailStore) => Row[]): ScreenHandle {
  const page = el.createDiv({ cls: 'private-mail-column' });
  const refresh = () => {
    const { store } = ctx.plugin.mailbox;
    const rows = store ? rowsOf(store) : [];
    const at = [...page.querySelectorAll('.hel-list-row')].indexOf(page.ownerDocument.activeElement!);
    page.empty();
    if (!rows.length) return void ui.emptyState(page, empty);
    const now = Date.now();
    const box = page.createDiv({ cls: 'private-mail-group' });
    const drawn = rows.map(({ message: m, ...row }) =>
      ui.listRow(box, { ...row, tooltip: `${row.title}\n${row.sub}`, meta: dayAndTime(m.at, now), onClick: () => ctx.go({ screen: 'message', id: m.id }) }));
    if (at >= 0) drawn[Math.min(at, drawn.length - 1)]?.focus({ preventScroll: true });
  };
  refresh();
  return { refresh };
}

export const spamIn = (store: MailStore): Message[] => store.list({ spam: true });

/** A command that a filter marked as spam is still listed: it says what ran. */
export function commandsIn(store: MailStore): Message[] {
  const commands = store.commands();
  return commands.size ? store.list().filter((m) => commands.has(m.id)) : [];
}

export const drawSpam = (el: HTMLElement, ctx: ScreenContext): ScreenHandle =>
  drawList(el, ctx, 'No spam. Mail that a filter marks as spam is listed here.', (store) => spamIn(store).map((message) => ({ message, title: senderName(message), sub: subjectOf(message) })));

export const drawCommands = (el: HTMLElement, ctx: ScreenContext): ScreenHandle =>
  drawList(el, ctx, 'No commands yet. Mail from an address on your Commands list shows here with what came of it.', (store) => {
    const commands = store.commands();
    return commandsIn(store).map((message) => {
      const look = commandLook(commands.get(message.id)!);
      return { message, icon: look.icon, title: subjectOf(message), sub: `${look.text} · ${senderName(message)}` };
    });
  });
