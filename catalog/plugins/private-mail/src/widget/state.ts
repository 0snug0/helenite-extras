// What the small widget says. Pure: it reads what the store holds and fetches nothing.
import { isUnread } from '../bundles';
import type { Home } from '../store/home';
import type { CheckStatus, Message } from '../store/types';
import { cameAt, inInbox } from '../ui/inbox/groups';
import { dayAndTime } from '../ui/words';

export interface WidgetFacts {
  home: Home;
  /** Why the mail of this project cannot be opened. */
  error: string;
  /** Null: this project never kept mail. */
  check: CheckStatus | null;
  /** How many addresses were on at the last check. Null: not known. */
  addressesOn: number | null;
  /** Whether there is any mail here, spam aside. */
  hasMail: boolean;
  /** What is neither spam nor done. */
  open: readonly Message[];
  isCommand(id: string): boolean;
  now: number;
}

export interface WidgetState {
  title: string;
  /** The newest unread message. */
  latest: Message | null;
  /** A sentence under it, or instead of it. */
  note: string;
}

const NAME = 'Private Mail';

/** What is wrong with the last check, with when mail was last checked. */
function problem(check: CheckStatus | null, now: number): string {
  const last = check?.checkedAt ? ` Last checked ${dayAndTime(check.checkedAt, now)}.` : '';
  switch (check?.state) {
    case 'offline':
      return `helenite.app cannot be reached.${last}`;
    case 'signed-out':
      return `Not signed in to Helenite.${last}`;
    case 'blocked':
      return check.message;
    case 'error':
      return `The last check failed.${last}`;
    default:
      return '';
  }
}

export function widgetState(f: WidgetFacts): WidgetState {
  const only = (note: string): WidgetState => ({ title: NAME, latest: null, note });
  if (f.error) return only('The mail in this project cannot be opened.');
  if (f.home.state !== 'here' && !f.hasMail) return only(f.home.state === 'other' ? `Mail is kept in ${f.home.name}.` : 'No project keeps your mail yet.');

  const unread = f.open.filter((m) => inInbox(m, f.now) && isUnread(m, f.isCommand(m.id)));
  const latest = unread.reduce<Message | null>((newest, m) => (newest && cameAt(newest) >= cameAt(m) ? newest : m), null);
  // A project that no longer fetches has an old check, which says nothing about now.
  const note = f.home.state === 'here' ? problem(f.check, f.now) : `Mail is kept in ${f.home.state === 'other' ? f.home.name : 'no project'}.`;
  if (latest) return { title: `${unread.length} unread`, latest, note };
  if (!note && !f.hasMail) {
    if (f.check?.state !== 'ok') return only('Checking for mail');
    if (f.addressesOn === 0) return only('No address is on yet.');
  }
  return { title: 'No unread mail', latest: null, note };
}
