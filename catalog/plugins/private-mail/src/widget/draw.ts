// The small widget: one card, and a click anywhere on it opens the inbox. The same in the side panel and in a note.
import { ui } from 'helenite';
import type { Mailbox } from '../store/mailbox';
import { ADDRESSES_ON } from '../sync/fetcher';
import { lineOf, senderName, shortTime } from '../ui/words';
import { widgetState, type WidgetState } from './state';

/** A message comes back from a snooze, and a day ends, with nothing else changing. */
const EVERY = 60_000;

function read(mailbox: Mailbox, now: number): WidgetState {
  const { store, error } = mailbox;
  const addresses = store?.meta(ADDRESSES_ON) ?? null;
  const commands = store?.commands();
  return widgetState({
    home: mailbox.home(),
    error,
    now,
    check: store?.status() ?? null,
    addressesOn: addresses === null ? null : Number(addresses),
    hasMail: !!store?.hasMail(),
    open: store?.list({ spam: false, done: false }) ?? [],
    isCommand: (id) => !!commands?.has(id),
  });
}

/** Draws into `el` and keeps it current. Returns a function that stops it. */
export function drawWidget(el: HTMLElement, mailbox: Mailbox, open: () => unknown): () => void {
  // Stays while its card is drawn again, so the keyboard stays on it.
  const root = el.createDiv({ cls: 'private-mail-widget', attr: { role: 'button', tabindex: '0', 'aria-label': 'Open the inbox' } });
  // Neither a note's editor nor the row around it is to take the click.
  root.addEventListener('click', (e) => {
    e.stopPropagation();
    void open();
  });
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    void open();
  });

  let shown = '';
  const draw = () => {
    const now = Date.now();
    const { title, latest, note } = read(mailbox, now);
    const message = latest && { from: senderName(latest), at: shortTime(latest.at, now), line: lineOf(latest) };
    const key = JSON.stringify([title, message, note]);
    if (key === shown) return;
    shown = key;
    root.empty();
    // The button's name is what it shows, so a screen reader reads the mail and not only what a click does.
    root.setAttribute('aria-label', [title, message && `${message.from}, ${message.at}: ${message.line}`, note, 'Open the inbox'].filter(Boolean).join('. '));
    const { body } = ui.card(root, { title });
    if (message) {
      const who = body.createDiv({ cls: 'private-mail-widget-who' });
      who.createEl('b', { text: message.from });
      who.createSpan({ text: ` · ${message.at}` });
      body.createDiv({ cls: 'private-mail-widget-line', text: message.line });
    }
    if (note) body.createDiv({ cls: 'private-mail-widget-note', text: note });
  };

  draw();
  const off = mailbox.onChange(draw);
  const timer = window.setInterval(draw, EVERY);
  return () => {
    off();
    window.clearInterval(timer);
  };
}
