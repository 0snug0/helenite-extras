import { defineConnector, type ConnectorAccounts, type ConnectorContext, type ConnectorMailMessage, type ConnectorMailSummary } from '../sdk';

// Read-only Gmail through the Google accounts granted to this vault (Settings → Accounts). Nothing here sends, drafts,
// labels, archives or deletes: the client has only searchMessages, readThread and readAttachment.
// Ids are Gmail's own (hex), as in a Gmail link.

export type GmailMessageSummary = ConnectorMailSummary;
export type GmailMessage = ConnectorMailMessage & { account: string };
export interface GmailThread { id: string; account: string; messages: GmailMessage[] }

const MAX = 200;
const NO_ACCOUNTS = 'gmail: this vault has no Google account with mail (Settings → Accounts)';
const NO_HOST = 'gmail: this Helenite cannot read mail for apps; update Helenite';

const googleMail = (acc: ConnectorAccounts) => acc.list().filter((a) => a.provider === 'google' && a.services.includes('mail'));

/** The account to use: the named one (label or id) if it is a granted Google mail account, else the only one. */
function pick(acc: ConnectorAccounts, account?: string): string {
  const pool = googleMail(acc);
  if (!pool.length) throw new Error(NO_ACCOUNTS);
  if (account) {
    const n = String(account).toLowerCase();
    const hit = pool.find((a) => a.id.toLowerCase() === n || a.label.toLowerCase() === n);
    if (!hit) throw new Error(`gmail: no Google mail account "${account}" in this vault`);
    return hit.id;
  }
  if (pool.length > 1) throw new Error(`gmail: name the account (${pool.map((a) => a.label).join(', ')})`);
  return pool[0].id;
}

function accountBacked(acc: ConnectorAccounts) {
  return {
    /** Messages matching a Gmail query (e.g. `in:inbox newer_than:7d`), newest first, up to 200, from every granted account unless one is named. */
    async searchMessages(o: { query: string; max?: number; account?: string }): Promise<{ messages: GmailMessageSummary[]; errors: { account: string; message: string }[] }> {
      if (!acc.mailMessages) throw new Error(NO_HOST);
      const ids = o?.account ? [pick(acc, o.account)] : googleMail(acc).map((a) => a.id);
      if (!ids.length) throw new Error(NO_ACCOUNTS);
      const max = Math.min(Math.max(1, Math.floor(Number(o?.max) || 50)), MAX);
      return acc.mailMessages({ query: String(o?.query ?? ''), accounts: ids, limit: max });
    },
    /** Every message of a thread, oldest first, with text, headers and attachment parts (`files`). */
    async readThread(threadId: string, o?: { account?: string }): Promise<GmailThread> {
      if (!acc.mailThread) throw new Error(NO_HOST);
      const t = await acc.mailThread({ account: pick(acc, o?.account), threadId: String(threadId) });
      return { id: t.id, account: t.account, messages: t.messages.map((m) => ({ ...m, account: t.account })) };
    },
    /** An attachment's bytes as base64, for `api.vault.writeBinary`. */
    async readAttachment(messageId: string, attachmentId: string, o?: { account?: string }): Promise<{ data: string; size: number }> {
      if (!acc.mailAttachment) throw new Error(NO_HOST);
      const r = await acc.mailAttachment({ account: pick(acc, o?.account), messageId: String(messageId), attachmentId: String(attachmentId) });
      return { data: r.data, size: r.size };
    },
  };
}

export const gmail = defineConnector({
  id: 'gmail',
  name: 'Gmail',
  description: 'Read-only mail (search, threads, attachments) from the Google accounts granted to this vault (Settings → Accounts).',
  secrets: [],
  settings: {},
  hosts: () => [],
  client(ctx: ConnectorContext) {
    if (ctx.accounts) return accountBacked(ctx.accounts);
    const none = async (): Promise<never> => { throw new Error(NO_ACCOUNTS); };
    return { searchMessages: none, readThread: none, readAttachment: none };
  },
});
