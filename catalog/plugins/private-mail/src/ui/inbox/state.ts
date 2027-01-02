// What the inbox shows besides mail: a page of its own when there is none, or a line above the list. Pure.
import type { Home } from '../../store/home';
import type { CheckStatus } from '../../store/types';
import { dayAndTime } from '../words';

/** What a button of a state does. */
export type Fix = 'settings' | 'keep' | 'check' | 'sign-in';

export interface State {
  kind: 'broken' | 'loading' | 'empty' | 'note';
  text: string;
  tone?: 'info' | 'warning' | 'danger';
  fix?: Fix;
}

/** What helenite.app says about the account, asked only while no project keeps the mail. Null: not answered yet. */
export type Account = { addressesOn: number } | { problem: string } | null;

export interface Facts {
  home: Home;
  /** Why the mail of this project cannot be opened. */
  error: string;
  /** Null: this project never kept mail. */
  check: CheckStatus | null;
  /** How many addresses were on at the last check. Null: not known. */
  addressesOn: number | null;
  account: Account;
  /** Whether there is any mail here at all, and whether any is in the inbox. */
  hasMail: boolean;
  hasInbox: boolean;
  now: number;
}

const NO_ADDRESS = 'No address is on yet. Turn one on to get mail here.';
const SIGNED_OUT = 'You are not signed in to Helenite. Sign in under Settings → Publishing to get mail.';

/** The line about the last check, if something is wrong. */
function problem({ check, now }: Facts): State | null {
  const last = check?.checkedAt ? ` Last checked ${dayAndTime(check.checkedAt, now)}.` : '';
  switch (check?.state) {
    case 'signed-out':
      return { kind: 'note', tone: 'warning', text: SIGNED_OUT, fix: 'sign-in' };
    case 'offline':
      return { kind: 'note', tone: 'warning', text: `helenite.app cannot be reached.${last}`, fix: 'check' };
    case 'blocked':
      return { kind: 'note', tone: 'danger', text: check.message };
    case 'error':
      return { kind: 'note', tone: 'danger', text: `The last check failed: ${check.message}${/[.!?]$/.test(check.message) ? '' : '.'}${last}`, fix: 'check' };
    default:
      return null;
  }
}

/** `note` goes above the list. `page` is there instead of a list. */
export function inboxState(f: Facts): { note: State | null; page: State | null } {
  if (f.error) return { note: null, page: { kind: 'broken', text: `The mail in this project cannot be opened: ${f.error}` } };
  const { home } = f;
  if (home.state !== 'here') {
    const kept: State =
      home.state === 'other'
        ? { kind: 'empty', text: `Mail is kept in ${home.name}.`, fix: 'keep' }
        : { kind: 'empty', text: 'No project keeps your mail yet.', fix: 'keep' };
    if (f.hasMail) return { note: { ...kept, kind: 'note', tone: 'info' }, page: f.hasInbox ? null : { kind: 'empty', text: 'All done.' } };
    if (home.state === 'other') return { note: null, page: kept };
    if (!f.account) return { note: null, page: { kind: 'loading', text: 'Loading…' } };
    if ('problem' in f.account && f.account.problem === 'signed-out') return { note: null, page: { kind: 'empty', text: SIGNED_OUT, fix: 'sign-in' } };
    return { note: null, page: 'addressesOn' in f.account && f.account.addressesOn ? kept : { kind: 'empty', text: NO_ADDRESS, fix: 'settings' } };
  }
  const note = problem(f);
  if (f.hasInbox) return { note, page: null };
  if (f.hasMail) return { note, page: { kind: 'empty', text: 'All done.' } };
  if (note) return { note: null, page: { ...note, kind: 'empty' } };
  if (f.check?.state !== 'ok') return { note: null, page: { kind: 'loading', text: 'Checking for mail' } };
  return { note: null, page: f.addressesOn === 0 ? { kind: 'empty', text: NO_ADDRESS, fix: 'settings' } : { kind: 'empty', text: 'No mail yet.' } };
}
