// Pin, Snooze and Done, for a message or a whole bundle: in the list and on the message screen.
import { ui, type MenuItemSpec } from 'helenite';
import type { MailStore } from '../store/db';
import type { Message } from '../store/types';
import { snoozeTimes } from './inbox/snooze';
import { clock, dayAndTime } from './words';

export interface Mark {
  id: 'pin' | 'snooze' | 'done';
  icon: string;
  label: string;
  pressed: boolean;
  /** `at` is where the snooze menu opens. */
  run(at: { x: number; y: number }, doc: Document): void;
}

/** The point under a button, for its menu. */
export function under(button: HTMLElement): { x: number; y: number } {
  const { left, bottom } = button.getBoundingClientRect();
  return { x: left, y: bottom };
}

/** What was done, with a way back: a mark takes mail out of sight, and a bundle's takes all of it. */
function undo(text: string, back: () => void): void {
  ui.notice(text, { action: { text: 'Undo', onClick: back } });
}

const count = (n: number) => (n === 1 ? '' : ` (${n} messages)`);

/** `after` runs when the mail left the inbox. */
export function marksFor(store: MailStore, messages: readonly Message[], after: () => void = () => {}): Mark[] {
  const ids = messages.map((m) => m.id);
  const pinned = messages.every((m) => m.pinned);
  const done = messages.every((m) => m.doneAt !== null);
  const snoozed = messages.every((m) => (m.snoozedUntil ?? 0) > Date.now());

  const snooze = (at: number) => {
    store.snooze(ids, at);
    after();
    undo(`Snoozed until ${dayAndTime(at, Date.now())}${count(ids.length)}`, () => {
      for (const m of messages) store.snooze([m.id], m.snoozedUntil);
    });
  };
  const menu = (): MenuItemSpec[] => {
    const now = Date.now();
    const times = snoozeTimes(now).map((t): MenuItemSpec => ({ title: `${t.title}, ${clock(t.at)}`, onClick: () => snooze(t.at) }));
    return snoozed ? [{ title: 'Back to the inbox now', onClick: () => store.snooze(ids, null) }, 'separator', ...times] : times;
  };

  return [
    { id: 'pin', icon: pinned ? 'pin-off' : 'pin', label: pinned ? 'Unpin' : 'Pin', pressed: pinned, run: () => store.setPinned(ids, !pinned) },
    {
      id: 'snooze', icon: 'clock', label: 'Snooze', pressed: snoozed,
      run: (at, doc) => void ui.menu(menu(), at, { doc }),
    },
    {
      id: 'done', icon: done ? 'inbox' : 'check', label: done ? 'Back to the inbox' : 'Done', pressed: false,
      run: () => {
        store.setDone(ids, !done);
        if (done) return;
        after();
        undo(`Done${count(ids.length)}`, () => store.setDone(ids, false));
      },
    },
  ];
}
