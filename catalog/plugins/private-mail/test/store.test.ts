import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { MailStore } from '../src/store/db';
import { claimHome, homeOf, projectAt } from '../src/store/home';
import { toSettings } from '../src/store/settings';
import { parseMail } from '../src/sync/parse';
import { AUTH, eml, FakeRelay, folder, project } from './helpers';

const save = async (store: MailStore, id: string, headers: string[] = [], at = 1) => {
  const raw = eml([`Message-ID: <${id}@x>`, ...headers]);
  return store.add({ id, to: 'shop.lugo@helenite.app', from: 'env@x', at, size: raw.length, auth: AUTH, spam: id.startsWith('spam') || undefined }, await parseMail(raw), raw);
};

describe('MailStore', () => {
  it('keeps what the relay forgets', async () => {
    const store = new MailStore(':memory:');
    expect(await save(store, 'a', ['Auto-Submitted:'])).toBe(true);
    expect(await save(store, 'a')).toBe(false);
    expect(store.get('a')).toMatchObject({ sentTo: 'shop.lugo@helenite.app', envelopeFrom: 'env@x', auth: AUTH, autoSubmitted: [''], messageId: '<a@x>', inReplyTo: null, threadId: 'a', spam: false });
    expect(store.get('nope')).toBeNull();
  });

  it('keeps marks, and tells of each change', async () => {
    const file = join(folder(), 'mail.db');
    const changed = vi.fn();
    const store = new MailStore(file, changed);
    await save(store, 'a', [], 1);
    await save(store, 'b', [], 2);
    await save(store, 'spam', [], 3);
    store.setPinned(['a', 'b'], true);
    store.setPinned(['b'], false);
    store.snooze(['a'], 50);
    store.setDone(['b'], true, 60);
    store.setOpened(['a'], 70);
    store.setOpened(['a'], 80);
    store.setBundle(['a'], 'Updates');
    expect(changed).toHaveBeenCalledTimes(10);
    store.close();
    const again = new MailStore(file);
    expect(again.get('a')).toMatchObject({ pinned: true, snoozedUntil: 50, doneAt: null, openedAt: 70, bundle: 'Updates' });
    expect(again.get('b')).toMatchObject({ pinned: false, doneAt: 60 });
    expect(again.list().map((m) => m.id)).toEqual(['spam', 'b', 'a']);
    expect(again.list({ spam: false, done: false }).map((m) => m.id)).toEqual(['a']);
    expect(again.list({ done: true }).map((m) => m.id)).toEqual(['b']);
  });

  it('puts a reply in the thread of a message, or of an answer sent from here', async () => {
    const store = new MailStore(':memory:');
    await save(store, 'a');
    await save(store, 'b', ['In-Reply-To: <a@x>'], 2);
    await save(store, 'c', ['In-Reply-To: <gone@x>', 'References: <a@x> <other@x>'], 3);
    store.db.prepare("INSERT INTO answer (thread_id, command_id, from_address, subject, text, message_id, state, at) VALUES ('a', 'a', 'lugo@helenite.app', 'Re: a', 'Done', '<sent@h>', 'sent', 4)").run();
    await save(store, 'd', ['In-Reply-To: <sent@h>'], 5);
    await save(store, 'e', ['In-Reply-To: <nobody@x>'], 6);
    expect(store.thread('a').map((m) => m.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(store.get('e')?.threadId).toBe('e');
  });

  it('refuses a second command with the same Message-ID', async () => {
    const store = new MailStore(':memory:');
    await save(store, 'a');
    await save(store, 'b');
    const run = (id: string) => store.db.prepare("INSERT INTO command (id, message_id, kind, state, at) VALUES (?, '<1@x>', 'ticket', 'running', 1)").run(id);
    run('a');
    expect(() => run('b')).toThrow(/UNIQUE/);
  });

  it('does not open a database of a newer version', () => {
    const file = join(folder(), 'mail.db');
    const newer = new DatabaseSync(file);
    newer.exec('PRAGMA user_version = 99');
    newer.close();
    expect(() => new MailStore(file)).toThrow(/newer version/);
  });
});

describe('the data folder', () => {
  it('stays out of git', () => {
    const root = folder();
    const box = project(root, 'p', new FakeRelay().relay);
    expect(existsSync(join(root, 'p/.helenite/private-mail'))).toBe(false);
    box.claim();
    box.close();
    execFileSync('git', ['init', '-q'], { cwd: join(root, 'p') });
    expect(readFileSync(join(root, 'p/.helenite/private-mail/.gitignore'), 'utf8')).toBe('*\n');
    expect(existsSync(join(root, 'p/.helenite/private-mail/mail.db'))).toBe(true);
    expect(execFileSync('git', ['status', '--porcelain', '-uall'], { cwd: join(root, 'p'), encoding: 'utf8' })).toBe('');
  });
});

describe('the home project', () => {
  it('follows a project that was moved, but not a copy of it', () => {
    const root = folder();
    const user = join(root, 'home');
    const at = (name: string) => projectAt(join(root, name), '.helenite');
    mkdirSync(join(root, 'a/.helenite'), { recursive: true });
    writeFileSync(join(root, 'a/.helenite/vault-id'), 'abcd-1234\n');
    expect(homeOf(user, at('a'))).toEqual({ state: 'none' });
    claimHome(user, at('a'));
    expect(homeOf(user, at('a'))).toEqual({ state: 'here' });
    cpSync(join(root, 'a'), join(root, 'copy'), { recursive: true });
    expect(homeOf(user, at('copy'))).toMatchObject({ state: 'other', name: 'a' });
    renameSync(join(root, 'a'), join(root, 'moved'));
    expect(homeOf(user, at('moved'))).toEqual({ state: 'here' });
    writeFileSync(join(user, 'private-mail.json'), 'not json');
    expect(homeOf(user, at('moved'))).toEqual({ state: 'none' });
  });
});

describe('toSettings', () => {
  it('starts with the agent on and nothing else set up, and repairs what is wrong', () => {
    const start = { aiOn: true, senders: [], send: { via: 'none', resendFrom: '', account: '' }, town: '' };
    for (const bad of [null, {}, { aiOn: 'no', senders: 'x', send: 3, town: 4 }]) expect(toSettings(bad)).toEqual(start);
    expect(toSettings({ aiOn: false, senders: [' You@Gmail.com', 'you@gmail.com', 1], send: { via: 'gmail', account: 'g1' }, town: 'Utrecht' })).toEqual({
      aiOn: false, senders: ['you@gmail.com'], send: { via: 'gmail', resendFrom: '', account: 'g1' }, town: 'Utrecht',
    });
  });
});
