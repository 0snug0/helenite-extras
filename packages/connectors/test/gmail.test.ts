import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { getConnector, gmail, type ConnectorAccounts, type ConnectorContext } from '../src';

const fake = (over: Partial<ConnectorAccounts> = {}, list?: ReturnType<ConnectorAccounts['list']>): ConnectorAccounts & { calls: any[] } => {
  const calls: any[] = [];
  return {
    calls,
    list: () => list ?? [
      { id: 'g1', label: 'Work', provider: 'google', services: ['calendar', 'mail'] },
      { id: 'g2', label: 'Calendar only', provider: 'google', services: ['calendar'] },
      { id: 'm1', label: 'Fastmail', provider: 'imap', services: ['mail'] },
    ],
    calendarEvents: async () => ({ events: [], errors: [] }),
    mailMessages: async (o) => { calls.push(['messages', o]); return { messages: [{ id: 'a1', threadId: 't1', from: 'x', subject: 's', date: 'd', snippet: '', account: 'Work' }], errors: [] }; },
    mailThread: async (o) => { calls.push(['thread', o]); return { id: o.threadId, account: 'Work', messages: [{ id: 'a1', threadId: o.threadId, from: 'x', subject: 's', date: 'd', snippet: '', to: [], cc: [], text: 't', attachments: [] }] }; },
    mailAttachment: async (o) => { calls.push(['attachment', o]); return { data: 'aGk=', size: 2, account: 'Work' }; },
    ...over,
  };
};
const ctxOf = (accounts?: ConnectorAccounts): ConnectorContext => ({ fetch: vi.fn(), settings: {}, accounts });

describe('gmail connector', () => {
  it('is registered, read-only, with no secrets or hosts', () => {
    expect(getConnector('gmail')).toBe(gmail);
    expect(gmail.secrets).toEqual([]);
    expect(gmail.hosts({})).toEqual([]);
    expect(Object.keys(gmail.client(ctxOf(fake()))).sort()).toEqual(['readAttachment', 'readThread', 'searchMessages']);
    const src = readFileSync(new URL('../src/connectors/gmail.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/mailDraft|mailModify|mailTrash|createDraft|\.send\(/);
  });
  it('searches only granted Google mail accounts and caps max at 200', async () => {
    const acc = fake();
    const r = await gmail.client(ctxOf(acc)).searchMessages({ query: 'in:inbox', max: 999 });
    expect(acc.calls).toEqual([['messages', { query: 'in:inbox', accounts: ['g1'], limit: 200 }]]);
    expect(r.messages[0]).toMatchObject({ id: 'a1', threadId: 't1', account: 'Work' });
  });
  it('reads a thread and an attachment on the one account, tagging messages', async () => {
    const acc = fake();
    const c = gmail.client(ctxOf(acc));
    const t = await c.readThread('t1');
    expect(t.messages[0].account).toBe('Work');
    expect(await c.readAttachment('a1', 'att')).toEqual({ data: 'aGk=', size: 2 });
    expect(acc.calls.slice(0, 2)).toEqual([['thread', { account: 'g1', threadId: 't1' }], ['attachment', { account: 'g1', messageId: 'a1', attachmentId: 'att' }]]);
  });
  it('names the account when there are several, and refuses one that is not Google mail', async () => {
    const two = fake({}, [{ id: 'g1', label: 'Work', provider: 'google', services: ['mail'] }, { id: 'g3', label: 'Home', provider: 'google', services: ['mail'] }]);
    const c = gmail.client(ctxOf(two));
    await expect(c.readThread('t')).rejects.toThrow('name the account (Work, Home)');
    expect((await c.readThread('t', { account: 'home' })).id).toBe('t');
    await expect(c.readThread('t', { account: 'Fastmail' })).rejects.toThrow('no Google mail account');
  });
  it('says what is missing: no accounts, or a host without mail reads', async () => {
    await expect(gmail.client(ctxOf()).searchMessages({ query: '' })).rejects.toThrow('no Google account with mail');
    await expect(gmail.client(ctxOf(fake({}, []))).searchMessages({ query: '' })).rejects.toThrow('no Google account with mail');
    await expect(gmail.client(ctxOf(fake({ mailThread: undefined }))).readThread('t')).rejects.toThrow('update Helenite');
  });
});
