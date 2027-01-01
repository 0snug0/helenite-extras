import { afterEach, describe, expect, it } from 'vitest';
import { checkKey } from '../src/send/check-key';
import { draftsOf, finishDraft, forwardId, freshDraft, NEW, replyId, savedDraft, saveDraft, startReply, type Draft } from '../src/send/drafts';
import { missing } from '../src/send/outbox';
import { fromAddress, recipients, subjectWith } from '../src/send/text';
import { fail } from './helpers';
import { sendSetup, type SendSetup } from './send-helpers';

let s: SendSetup;
afterEach(() => s?.mailbox.close());
const draft = async (id = replyId('maya')): Promise<Draft> => ({ ...(await freshDraft(s.store, id))!, text: 'Saturday works.' });

describe('what is written', () => {
  it('takes addresses as people type them', () => {
    expect(recipients('Maya <maya@example.com>, bob@example.com; maya@example.com')).toEqual({ addresses: ['maya@example.com', 'bob@example.com'], wrong: null });
    expect(recipients(' ')).toEqual({ addresses: [], wrong: null });
    for (const bad of ['maya', 'maya@example', 'maya@example.com, bob', 'a b@example.com x@']) expect(recipients(bad).wrong, bad).not.toBeNull();
  });

  it('puts one Re: or Fwd: before a subject', () => {
    expect([subjectWith('Re', 'Dinner'), subjectWith('Re', 'RE: Dinner'), subjectWith('Fwd', 'Fw: a\n b'), subjectWith('Re', '')]).toEqual(['Re: Dinner', 'RE: Dinner', 'Fw: a b', 'Re:']);
  });

  it('never sends from helenite.app', () => {
    expect(fromAddress('Lugo <me@lugo.example>')).toEqual({ from: 'Lugo <me@lugo.example>' });
    for (const bad of ['', 'me', 'lugo@helenite.app', 'Lugo <lugo@HELENITE.app>', 'a@x.helenite.app', 'a@b.example, c@d.example']) expect(fromAddress(bad), bad).toHaveProperty('problem');
  });

  it('answers Reply-To when the message has one, and quotes the message only in a forward', async () => {
    s = await sendSetup();
    expect(await freshDraft(s.store, replyId('maya'))).toMatchObject({ kind: 'reply', to: 'maya@example.com', subject: 'Re: Dinner on Saturday?', text: '' });
    expect(await freshDraft(s.store, replyId('shop'))).toMatchObject({ to: 'help@shop.example' });
    const forward = (await freshDraft(s.store, forwardId('maya')))!;
    expect(forward).toMatchObject({ to: '', subject: 'Fwd: Dinner on Saturday?' });
    expect(forward.text).toContain('From: Maya <maya@example.com>');
    expect(forward.text).toMatch(/\n\nAre you free\?$/);
    expect(await freshDraft(s.store, replyId('gone'))).toBeNull();
    expect(missing(forward)).toEqual({ to: 'Add an address.' });
  });

  it('opens a suggested reply with its text, over what was typed already', async () => {
    s = await sendSetup();
    expect(await startReply(s.store, 'maya', 'Yes!')).toBe(replyId('maya'));
    expect(savedDraft(s.store, replyId('maya'))!.text).toBe('Yes!');
    await startReply(s.store, 'maya', 'No.');
    expect(savedDraft(s.store, replyId('maya'))!.text).toBe('No.\n\nYes!');
    expect(await startReply(s.store, 'gone', 'x')).toBeNull();
  });

  it('lets a message be answered again once the first answer is out', async () => {
    s = await sendSetup();
    const d = await draft();
    saveDraft(s.store, d, 1);
    finishDraft(s.store, d, 'sent', null, 2);
    saveDraft(s.store, await draft(), 3);
    expect(draftsOf(s.store, 'maya').map((x) => x.state)).toEqual(['sent', 'draft']);
  });
});

describe('Resend', () => {
  it('sends, with the answers going to the address the message came to', async () => {
    s = await sendSetup({ via: 'resend', resendFrom: 'me@lugo.example' });
    const sent = await s.outbox.send(await draft());
    expect(s.sent).toEqual([{
      from: 'me@lugo.example', to: ['maya@example.com'], subject: 'Re: Dinner on Saturday?', text: 'Saturday works.', reply_to: 'shop.lugo@helenite.app',
      headers: { 'In-Reply-To': '<maya@example.com>', References: '<first@example.com> <maya@example.com>' },
    }]);
    expect(sent).toMatchObject({ out: { state: 'sent' } });
    expect(draftsOf(s.store, 'maya')).toMatchObject([{ state: 'sent', text: 'Saturday works.' }]);
    expect(s.opened).toEqual([]);
  });

  it('puts the own address in Reply-To of a new message, unless it is off', async () => {
    s = await sendSetup({ via: 'resend', resendFrom: 'me@lugo.example' });
    const one = async () => s.outbox.send({ ...(await draft(NEW)), to: 'bob@example.com', subject: 'Hi' });
    await one();
    s.fake.addresses[0]!.on = false;
    await one();
    s.fake.before = () => { throw fail('signed-out'); };
    await one();
    expect(s.sent.map((m) => m.reply_to)).toEqual(['lugo@helenite.app', undefined, undefined]);
    s.fake.before = () => { throw fail('offline'); };
    expect(await one()).toHaveProperty('problem');
    expect(s.sent).toHaveLength(3);
  });

  it('keeps the draft and the reason when it fails', async () => {
    s = await sendSetup({ via: 'resend', resendFrom: 'me@lugo.example' });
    const d = await draft();
    const after = async (answer: typeof s.answer) => {
      s.answer = answer;
      await s.outbox.send(d);
      expect(savedDraft(s.store, d.id)).toMatchObject({ state: 'draft', text: 'Saturday works.' });
      return s.outbox.problems.get(d.id)!;
    };
    const says = (status: number, name: string, message: string) => () => ({ status, text: JSON.stringify({ name, message }) });
    expect(await after(says(403, 'validation_error', 'The lugo.example domain is not verified.'))).toEqual({ text: 'Resend did not send it: The lugo.example domain is not verified.' });
    expect(await after(says(401, 'validation_error', 'API key is invalid'))).toMatchObject({ settings: true });
    expect((await after(() => ({ status: 502, text: '<html>' }))).text).toContain('may have been sent');
    expect((await after(() => { throw new Error('fetch failed'); })).text).toContain('may have been sent');
    expect(await after(() => { throw new Error('Resend must be reconnected in Settings'); })).toMatchObject({ settings: true });
    // The same message keeps its key, so Resend does not send it twice; a changed one is another.
    expect(new Set(s.keys).size).toBe(1);
    await after(() => ({ status: 500, text: '' }));
    await s.outbox.send({ ...d, text: 'Sunday?' });
    expect(new Set(s.keys).size).toBe(2);
  });

  it('asks for the key and the From address when they are missing', async () => {
    s = await sendSetup({ via: 'resend' });
    expect(await s.outbox.send(await draft())).toMatchObject({ problem: { settings: true } });
    s.settings.resendFrom = 'me@lugo.example';
    s.accounts = [];
    expect(await s.outbox.send(await draft())).toMatchObject({ problem: { text: 'This project has no Resend key. Add one.', settings: true } });
    expect(s.sent).toEqual([]);
  });

  it('sends once when asked twice', async () => {
    s = await sendSetup({ via: 'resend', resendFrom: 'me@lugo.example' });
    const d = await draft();
    await Promise.all([s.outbox.send(d), s.outbox.send(d)]);
    expect(s.sent).toHaveLength(1);
  });

  it('accepts a key that may only send, and refuses a wrong one', async () => {
    const says = (status: number, name = '', message = '') => async () => ({ status, text: JSON.stringify({ name, message }) });
    await checkKey('re_123', says(200));
    await checkKey('re_123', says(401, 'restricted_api_key', 'This API key is restricted to only send emails.'));
    await expect(checkKey('re_123', says(400, 'validation_error', 'API key is invalid'))).rejects.toThrow('API key is invalid');
    await expect(checkKey('re_123', says(403, 'restricted_api_key', 'API key is not active'))).rejects.toThrow('not active');
    await expect(checkKey('sk-1', says(200))).rejects.toThrow('re_');
  });
});

describe('Gmail', () => {
  it('makes a draft, opens it, and does not call it sent', async () => {
    s = await sendSetup({ via: 'gmail', account: 'g1' });
    await s.outbox.send(await draft());
    expect(s.drafts).toEqual([{ account: 'g1', to: ['maya@example.com'], subject: 'Re: Dinner on Saturday?', text: 'Saturday works.', inReplyTo: '<maya@example.com>', references: '<first@example.com> <maya@example.com>' }]);
    expect(s.opened).toEqual(['https://mail.google.com/mail/#drafts/1']);
    expect(draftsOf(s.store, 'maya')).toMatchObject([{ state: 'gmail', webUrl: 'https://mail.google.com/mail/#drafts/1' }]);
    expect(s.sent).toEqual([]);
  });

  it('keeps the draft when Google refuses, and opens nothing', async () => {
    s = await sendSetup({ via: 'gmail' });
    s.gmailError = fail('choose-account');
    expect(await s.outbox.send(await draft())).toMatchObject({ problem: { settings: true } });
    s.gmailError = fail('offline');
    expect(await s.outbox.send(await draft())).toMatchObject({ problem: { text: expect.stringContaining('may be in your Gmail already') } });
    expect([s.opened, draftsOf(s.store, 'maya').map((d) => d.state)]).toEqual([[], ['draft']]);
  });
});

