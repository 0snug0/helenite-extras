// Sending through Resend or Gmail, and what was written about a message, on its screen.
import type { GmailApi } from 'helenite';
import type PrivateMailPlugin from '../main';
import { MESSAGE_ORDER } from '../slots';
import { drawWritten } from '../ui/compose/written';
import { Outbox } from './outbox';
import { RESEND_TYPE, type ResendAnswer } from './resend';

export interface Accounts {
  gmail: GmailApi;
  list(type: string): Promise<{ id: string }[]>;
  call(o: { account: string; method: string; args?: unknown }): Promise<unknown>;
}

export const accountsOf = (plugin: PrivateMailPlugin): Accounts => (plugin.app as unknown as { accounts: Accounts }).accounts;

export function setup(plugin: PrivateMailPlugin): void {
  const accounts = () => accountsOf(plugin);
  plugin.outbox = new Outbox({
    store: () => plugin.mailbox.store,
    settings: () => plugin.mailSettings.send,
    relay: () => plugin.mailbox.relay,
    gmail: () => accounts().gmail,
    resendAccounts: () => accounts().list(RESEND_TYPE),
    resend: (account, args) => accounts().call({ account, method: 'send', args }) as Promise<ResendAnswer>,
    open: (url) => void window.open(url),
  });
  plugin.slots.message.add({ id: 'written', order: MESSAGE_ORDER.reply, draw: (el, ctx) => drawWritten(el, plugin, ctx) });
}
