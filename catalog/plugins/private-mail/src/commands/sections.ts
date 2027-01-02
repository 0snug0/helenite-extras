// On the message screen: the answer to a command, and the rest of its thread.
import { ui } from 'helenite';
import type { MessageContext } from '../screen';
import type { MailStore } from '../store/db';
import { commandLook } from '../ui/inbox/rows';
import { dayAndTime, senderName } from '../ui/words';
import { answersIn, commandOf, type Answer } from './table';
import { splitQuoted } from './text';

const sentence = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);

/** What became of an answer. `note`: it needs the user's eye. */
export function sentLine(a: Answer, now: number): { text: string; note: boolean } {
  const why = a.reason ? ` ${sentence(a.reason)}` : '';
  if (a.state === 'sent') return { text: `Emailed to your Google address · ${dayAndTime(a.at, now)}`, note: false };
  if (a.state === 'sending') return { text: 'Being emailed to your Google address', note: false };
  return { text: a.state === 'unknown' ? `May have been sent.${why}` : `Not sent.${why}`, note: true };
}

interface Board {
  openTicket?(id: string): Promise<boolean>;
}

export function drawAnswers(el: HTMLElement, store: MailStore | null, { id }: MessageContext, queue: unknown): void {
  const command = store && commandOf(store, id);
  const m = command && store.get(id);
  if (!m) return;
  const answers = answersIn(store, m.threadId).filter((a) => a.commandId === id);
  if (!answers.length) {
    // Running, or cut short: there is no answer to show.
    const text = commandLook(command).text;
    if (command.state === 'running') ui.loadingState(el, text);
    else ui.callout(el, { tone: 'warning', text: sentence(text) });
    return;
  }
  for (const a of answers) {
    const card = ui.card(el, { title: 'Answer', icon: command.state === 'failed' ? 'x' : 'reply' });
    const board = queue as Board | null;
    if (command.tickets.length && typeof board?.openTicket === 'function') {
      const actions = card.head.createDiv({ cls: 'private-mail-answer-actions' });
      for (const ticket of command.tickets) {
        ui.button(actions, {
          icon: 'arrow-up-right', label: `Open ${ticket}`, variant: 'icon',
          onClick: async () => {
            if (!(await board.openTicket!(ticket))) ui.notice(`${ticket} is not in the work queue.`, { kind: 'error' });
          },
        });
      }
    }
    ui.threadText(card.body, a.text).addClass('private-mail-answer');
    const line = sentLine(a, Date.now());
    if (line.note) ui.callout(card.body, { tone: 'warning', text: line.text });
    else card.body.createDiv({ cls: 'private-mail-hint', text: line.text });
  }
}

const firstLine = (text: string) => text.trim().split('\n', 1)[0]!.trim();

export function drawThread(el: HTMLElement, store: MailStore | null, { id, go }: MessageContext): void {
  const m = store?.get(id);
  if (!store || !m) return;
  const commands = store.commands();
  const messages = store.thread(m.threadId).filter((t) => t.id !== id && !t.spam).map((t) => {
    const command = commands.get(t.id);
    const sub = firstLine(splitQuoted(t.text).own) || t.subject;
    return { at: t.at, id: t.id, title: command ? 'You' : senderName(t), icon: command ? 'terminal' : 'mail', sub };
  });
  // The answer to this message stands above in full.
  const answers = answersIn(store, m.threadId).filter((a) => a.commandId !== id)
    .map((a) => ({ at: a.at, id: a.commandId, title: 'Answer', icon: 'reply', sub: firstLine(a.text) }));
  const rows = [...messages, ...answers].sort((a, b) => a.at - b.at);
  if (!rows.length) return;
  ui.sectionHeading(el, { title: 'In this thread', level: 3 }).el.addClass('private-mail-day');
  const group = el.createDiv({ cls: 'private-mail-group' });
  const now = Date.now();
  for (const { at, id: target, ...row } of rows) {
    ui.listRow(group, { ...row, sub: row.sub || undefined, tooltip: row.sub ? `${row.title}\n${row.sub}` : row.title, meta: dayAndTime(at, now), chevron: true, onClick: () => go({ screen: 'message', id: target }) });
  }
}
