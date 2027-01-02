import { afterEach, describe, expect, it } from 'vitest';
import { bundleOf, bundleRules, isUnread, type BundleRule } from '../src/bundles';
import type { Mailbox } from '../src/store/mailbox';
import type { Message } from '../src/store/types';
import { Fetcher } from '../src/sync/fetcher';
import { bundleLine, groupMail, inInbox } from '../src/ui/inbox/groups';
import { snoozeTimes } from '../src/ui/inbox/snooze';
import { inboxState, type Facts } from '../src/ui/inbox/state';
import { lineOf } from '../src/ui/words';
import { AUTH, eml, FakeRelay, folder, project } from './helpers';

const NOW = new Date(2027, 0, 1, 12).getTime(); // a Friday
const at = (day: number, hour: number) => new Date(2027, 0, 1 + day, hour).getTime();
let n = 0;
const mail = (more: Partial<Message> = {}): Message => ({
  id: `m${n++}`, sentTo: 'lugo@helenite.app', envelopeFrom: '', at: at(0, 9), size: 1, auth: AUTH, messageId: null, inReplyTo: null, references: [],
  autoSubmitted: [], from: [{ name: 'Maya', address: 'maya@example.com' }], to: [], cc: [], date: null, subject: 'Hi', text: '', list: false, unreadable: false,
  spam: false, unforwarded: false, bundle: null, threadId: '', pinned: false, snoozedUntil: null, doneAt: null, openedAt: null, ...more,
});
const from = (name: string, address: string) => ({ from: [{ name, address }] });
const rule = (more: Partial<BundleRule>): BundleRule => ({ bundle: 'Mine', from: null, subject: null, sentTo: null, list: null, ...more });

describe('bundles', () => {
  it('sorts by the built-in rules, the first that fits', () => {
    expect(bundleOf(mail())).toBeNull();
    expect(bundleOf(mail({ subject: 'Your receipt', list: true }))).toBe('Purchases');
    expect(bundleOf(mail(from('Bike shop', 'orders@bikes.example')))).toBe('Purchases');
    expect(bundleOf(mail({ subject: 'Crossing the border' }))).toBeNull();
    expect(bundleOf(mail({ list: true, ...from('', 'no-reply@x.example') }))).toBe('Newsletters');
    expect(bundleOf(mail(from('', 'noreply@x.example')))).toBe('Updates');
    expect(bundleOf(mail({ autoSubmitted: ['auto-generated'] }))).toBe('Updates');
    expect(bundleOf(mail({ autoSubmitted: ['No; x=y'] }))).toBeNull();
  });

  it('puts the rules of the user first', () => {
    const receipt = mail({ subject: 'Your receipt', sentTo: 'shop.lugo@helenite.app', ...from('Bandcamp', 'noreply@bandcamp.example') });
    const fits = (more: Partial<BundleRule>) => bundleOf(receipt, [rule(more)]) === 'Mine';
    expect([fits({ from: 'bandcamp' }), fits({ from: '*@bandcamp.example' }), fits({ subject: 'RECEIPT' }), fits({ sentTo: 'shop' }), fits({ sentTo: 'shop.lugo@helenite.app' }), fits({ list: false })]).toEqual(Array(6).fill(true));
    expect([fits({}), fits({ from: '*@example' }), fits({ from: 'bandcamp', subject: 'invoice' }), fits({ sentTo: 'sho' }), fits({ list: true })]).toEqual(Array(5).fill(false));
    expect(bundleOf(mail(from('', 'ab')), [rule({ from: 'ab*b' })])).toBeNull();
  });

  it('counts as unread what was not opened, done, spam or a command', () => {
    expect(isUnread(mail(), false)).toBe(true);
    expect([isUnread(mail(), true), isUnread(mail({ spam: true }), false), isUnread(mail({ doneAt: 1 }), false), isUnread(mail({ openedAt: 1 }), false)]).toEqual(Array(4).fill(false));
  });
});

describe('the list', () => {
  const titles = (list: Message[], more = {}) => groupMail(list, { now: NOW, ...more }).map((g) => [g.title, g.items.map((i) => i.bundle ?? i.messages[0]!.id)]);

  it('groups by pinned, day, week and month', () => {
    const list = [mail({ id: 'p', pinned: true, at: at(-40, 9) }), mail({ id: 't' }), mail({ id: 'y', at: at(-1, 23) }), mail({ id: 'w', at: at(-4, 9) }), mail({ id: 'l', at: at(-5, 9) }), mail({ id: 'm', at: at(-40, 9) })];
    const got = titles(list);
    expect(got.slice(0, 4)).toEqual([['Pinned', ['p']], ['Today', ['t']], ['Yesterday', ['y']], ['This week', ['w']]]);
    expect(got.slice(4).map((g) => g[1])).toEqual([['l'], ['m']]);
    expect(got[4]![0]).toContain('2026');
  });

  it('folds a bundle per group, and never a command or a search result', () => {
    const list = [1, 2].flatMap((i) => [mail({ id: `r${i}`, subject: 'Receipt' }), mail({ id: `o${i}`, subject: 'Receipt', at: at(-1, i) })]);
    expect(titles(list)).toEqual([['Today', ['Purchases']], ['Yesterday', ['Purchases']]]);
    expect(titles(list, { isCommand: (id: string) => id === 'r1' })[0]).toEqual(['Today', ['r1', 'Purchases']]);
    expect(titles(list, { flat: true })[0]).toEqual(['Today', ['r1', 'r2']]);
  });

  it('hides snoozed mail, and brings it back at the time it was snoozed to', () => {
    const m = mail({ id: 's', at: at(-20, 9), snoozedUntil: at(0, 11) });
    expect(inInbox(m, at(0, 10))).toBe(false);
    expect(inInbox(m, NOW)).toBe(true);
    expect(titles([m])[0]![0]).toBe('Today');
  });

  it('says in one line what a bundle holds', () => {
    const two = [mail({ subject: 'Your receipt', ...from('Bandcamp', 'a@b') }), mail({ subject: 'NASA news', ...from('Bike shop', 'c@d') })];
    expect(bundleLine(two, false)).toBe('Bandcamp: your receipt · Bike shop: NASA news');
    expect(bundleLine(two, true)).toBe('Bandcamp, Bike shop');
    const five = ['A', 'B', 'C', 'D', 'E'].map((name) => mail(from(name, '')));
    expect(bundleLine(five, false)).toBe('A, B and 3 more');
    expect(bundleLine(five, true)).toBe('A and 4 more');
  });

  it('shows the text only when it goes on from the subject', () => {
    expect(lineOf(mail({ subject: 'Dinner?', text: 'Dinner? Know a place?\nMaya' }))).toBe('Dinner? Know a place?');
    expect(lineOf(mail({ subject: 'Dinner?', text: 'Hello' }))).toBe('Dinner?');
    expect(lineOf(mail({ subject: '', text: '' }))).toBe('(no subject)');
  });
});

describe('the snooze menu', () => {
  const offers = (now: number) => snoozeTimes(now).map((t) => [t.title, new Date(t.at).getDay(), new Date(t.at).getHours()]);
  it('offers this evening, tomorrow, Saturday and Monday', () => {
    expect(offers(NOW)).toEqual([['Later today', 5, 18], ['Tomorrow', 6, 8], ['Saturday', 6, 9], ['Monday', 1, 8]]);
  });
  it('offers 3 hours in the evening, and Monday once on a Sunday', () => {
    expect(offers(at(2, 19))).toEqual([['In 3 hours', 0, 22], ['Tomorrow', 1, 8], ['Saturday', 6, 9]]);
    expect(snoozeTimes(at(1, 10)).find((t) => t.title === 'Saturday')!.at).toBe(at(8, 9));
  });
});

describe('the states', () => {
  const ok = { state: 'ok' as const, message: '', checkedAt: NOW };
  const facts: Facts = { home: { state: 'here' }, error: '', check: ok, addressesOn: 1, account: null, hasMail: true, hasInbox: true, now: NOW };
  const look = (more: Partial<Facts>) => {
    const { note, page } = inboxState({ ...facts, ...more });
    return [note && `${note.text}|${note.fix}`, page && `${page.kind}|${page.text}|${page.fix}`];
  };
  const none = { home: { state: 'none' as const }, check: null, addressesOn: null, hasMail: false, hasInbox: false };
  const empty = { hasMail: false, hasInbox: false };

  it('shows the list alone when all is well', () => expect(look({})).toEqual([null, null]));
  it('asks for an address when none is on', () => {
    expect(look({ ...none, account: { addressesOn: 0 } })[1]).toMatch(/^empty\|No address is on yet.*\|settings$/);
    expect(look({ ...empty, addressesOn: 0 })[1]).toMatch(/\|settings$/);
    expect(look(none)[1]).toMatch(/^loading/);
  });
  it('says where to sign in', () => {
    expect(look({ ...none, account: { problem: 'signed-out' } })[1]).toMatch(/Settings → Publishing.*\|sign-in$/);
    expect(look({ check: { ...ok, state: 'signed-out' } })).toEqual([expect.stringMatching(/Settings → Publishing/), null]);
  });
  it('names the project that keeps the mail', () => {
    const home = { state: 'other' as const, name: 'media', path: '/x' };
    expect(look({ home, ...empty })).toEqual([null, 'empty|Mail is kept in media.|keep']);
    expect(look({ home })).toEqual(['Mail is kept in media.|keep', null]);
    expect(look({ ...none, account: { addressesOn: 1 } })[1]).toMatch(/\|keep$/);
  });
  it('says what is wrong above the list, or in its place', () => {
    expect(look({ check: { ...ok, state: 'offline' } })[0]).toMatch(/cannot be reached\. Last checked .*\|check$/);
    expect(look({ check: { ...ok, state: 'blocked', message: 'Stopped.' } })[0]).toBe('Stopped.|undefined');
    expect(look({ check: { state: 'offline', message: '', checkedAt: null }, ...empty })).toEqual([null, 'empty|helenite.app cannot be reached.|check']);
    expect(look({ error: 'disk' })[1]).toMatch(/^broken\|.*disk/);
  });
  it('tells no mail from all done', () => {
    expect(look({ ...empty })[1]).toMatch(/No mail yet/);
    expect(look({ hasInbox: false })[1]).toMatch(/All done/);
  });
});

describe('the store', () => {
  let box: Mailbox;
  afterEach(() => box.close());
  it('searches every word, in done mail too and never in spam, and reads the rules in order', async () => {
    const fake = new FakeRelay();
    fake.put('a', eml(['From: Zoë <zoe@example.com>', 'Subject: The ÉCLAIR plan'], 'Bring sugar'));
    fake.put('b', eml(['From: Zoë <zoe@example.com>', 'Subject: Other']));
    fake.put('c', eml(['From: Zoë <zoe@example.com>', 'Subject: Spam']), { spam: true });
    box = project(folder(), 'p', fake.relay);
    box.claim();
    await new Fetcher(box).run();
    const store = box.store!;
    store.setDone(['a'], true);
    const ids = (q: string) => store.search(q).map((m) => m.id);
    expect([ids('éclair SUGAR'), ids('zoë'), ids('zoe@example'), ids('address'), ids('  ')]).toEqual([['a'], ['b', 'a'], ['b', 'a'], [], []]);
    expect(store.search('zoë', 1)).toHaveLength(1);
    expect(store.meta('addresses-on')).toBe('1');
    store.db.exec("INSERT INTO bundle_rule (position, bundle, list) VALUES (2, 'Second', 0), (1, 'First', NULL)");
    expect(bundleRules(store).map((r) => [r.bundle, r.list])).toEqual([['First', null], ['Second', false]]);
  });
});
