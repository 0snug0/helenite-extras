// @vitest-environment jsdom
// The newsletter digest, from newsletters that arrive to the lines under their bundle, with a fake helenite.app and agent.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { historyOf } from '../src/ai/digest/history';
import { digestJob, readDigest } from '../src/ai/digest/job';
import { DigestMaker, EVERY_MS, QUIET_MS } from '../src/ai/digest/maker';
import { drawDigest } from '../src/ai/digest/section';
import { digests } from '../src/ai/digest/table';
import type { AiJob, AiResult } from '../src/ai/run';
import type { Mailbox } from '../src/store/mailbox';
import { Fetcher } from '../src/sync/fetcher';
import { eml, FakeRelay, folder, project } from './helpers';

const make = (tag: string) =>
  function (this: HTMLElement, o: { cls?: string; text?: string } = {}) {
    const el = this.appendChild(document.createElement(tag));
    if (o.cls) el.className = o.cls;
    if (o.text) el.textContent = o.text;
    return el;
  };
Object.assign(HTMLElement.prototype, {
  createDiv: make('div'),
  createEl(this: HTMLElement, tag: string, o: object) { return make(tag).call(this, o); },
  appendText(this: HTMLElement, t: string) { this.append(t); },
});

const AT = new Date(2027, 0, 1, 12).getTime();
const open: Mailbox[] = [];
beforeEach(() => void vi.useFakeTimers({ now: AT, toFake: ['setTimeout', 'clearTimeout', 'Date'] }));
afterEach(() => {
  open.splice(0).forEach((b) => b.close());
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const PICKS = { picks: [{ number: 2, why: 'has a piece on plugin APIs.' }], reason: 'Because you open most posts on plugins.' };

function setup() {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  const fake = new FakeRelay();
  const mailbox = project(folder(), 'a', fake.relay);
  open.push(mailbox);
  mailbox.claim();
  const store = mailbox.store!;
  const s = { aiOn: true, jobs: [] as AiJob[], ai: (_: AiJob): AiResult | Promise<AiResult> => ({ ok: true, value: PICKS }) };
  const maker = new DigestMaker({ store: () => mailbox.store, aiOn: () => s.aiOn, runAi: async (job) => (s.jobs.push(job), s.ai(job)), ready: Promise.resolve() });
  mailbox.onChange(() => maker.changed());
  const arrive = async (...mails: { id: string; from?: string; body?: string; at?: number; person?: boolean }[]) => {
    for (const { id, from = id, body = 'Text', at = Date.now(), person } of mails) {
      fake.put(id, eml([...(person ? [] : [`List-Id: <${from}.example>`]), `From: ${from} <${from}@example.com>`, `Subject: About ${id}`], body), { at });
    }
    await new Fetcher(mailbox).run();
  };
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const draw = (ids: string[]) => {
    const el = document.createElement('div');
    drawDigest(el, { store: mailbox.store, aiOn: s.aiOn, hasHistory: () => historyOf(store).size > 0 }, { ids, go: () => {}, redraw: () => {} });
    return [...(el.firstElementChild?.children ?? [])].map((c) => c.textContent);
  };
  return Object.assign(s, { mailbox, store, maker, arrive, pass, draw });
}

describe('making a digest', () => {
  it('asks nothing without history, and says so; the first newsletter opened is enough', async () => {
    const s = setup();
    await s.arrive({ id: 'a' }, { id: 'b' }, { id: 'maya', person: true });
    s.store.setOpened(['maya']);
    await s.pass(QUIET_MS);
    expect(s.jobs).toHaveLength(0);
    expect(s.draw(['a', 'b'])).toEqual(['Nothing to go on yet.', 'Your agent picks from what you open, pin and mark done.']);
    s.store.setOpened(['a']);
    expect(s.draw(['a', 'b'])).toEqual([]);
    await s.pass(QUIET_MS);
    expect(s.jobs).toHaveLength(1);
    expect(digests(s.store)).toEqual([{ at: AT + 2 * QUIET_MS, picks: [{ id: 'b', why: 'has a piece on plugin APIs' }], reason: 'you open most posts on plugins', covers: ['a', 'b'] }]);
    expect(s.draw(['a', 'b'])).toEqual(['Picked for you: b has a piece on plugin APIs.', 'Because you open most posts on plugins. 1 other skipped.']);
  });

  it('gives the agent no tools, and the counts and mail as data', async () => {
    const s = setup();
    await s.arrive({ id: 'old', from: 'weekly', at: AT - 3 * 86_400_000 }, { id: 'new', from: 'weekly', body: `Start ${'x'.repeat(5000)} end` }, { id: 'maya', person: true });
    s.store.setOpened(['old']);
    s.store.setPinned(['old'], true);
    s.store.setDone(['old'], true);
    await s.pass(QUIET_MS);
    const [job] = s.jobs;
    expect([job!.tools, job!.cwd, job!.model]).toEqual([undefined, undefined, 'haiku']);
    expect(job!.untrusted).toContain('weekly: received 2, opened 1, pinned 1, marked done 1');
    expect(job!.untrusted).toContain('Subject: About new\n\nStart x');
    expect(job!.untrusted).not.toMatch(/ end|About old|maya/);
    expect(job!.instructions).not.toMatch(/weekly/);
  });

  it('remakes it for new newsletters, at most once an hour', async () => {
    const s = setup();
    await s.arrive({ id: 'a' }, { id: 'b' });
    s.store.setOpened(['a']);
    await s.pass(QUIET_MS);
    s.store.setDone(['a'], true);
    await s.pass(EVERY_MS);
    expect(s.jobs).toHaveLength(1);
    await s.arrive({ id: 'c' });
    await s.pass(QUIET_MS);
    expect(s.jobs).toHaveLength(2);
    await s.arrive({ id: 'd' });
    await s.pass(EVERY_MS / 2);
    expect(s.jobs).toHaveLength(2);
    await s.pass(EVERY_MS / 2);
    expect(s.jobs).toHaveLength(3);
    expect(digests(s.store)[0]!.covers.sort()).toEqual(['b', 'c', 'd']);
  });

  it('waits an hour after a failure too, and saves nothing of it', async () => {
    const s = setup();
    s.ai = () => ({ ok: false, code: 'limit', message: 'Later.' });
    await s.arrive({ id: 'a' });
    s.store.setOpened(['a']);
    await s.pass(EVERY_MS / 2);
    expect(s.jobs).toHaveLength(1);
    s.ai = () => ({ ok: true, value: 'I cannot' });
    await s.pass(EVERY_MS / 2 + QUIET_MS);
    expect(s.jobs).toHaveLength(2);
    expect(digests(s.store)).toEqual([]);
    expect(s.draw(['a'])).toEqual([]);
  });

  it('not with AI off, also when it is switched off while the agent is at work', async () => {
    const s = setup();
    s.aiOn = false;
    await s.arrive({ id: 'a' }, { id: 'b' });
    expect(s.draw(['a', 'b'])).toEqual([]);
    s.store.setOpened(['a']);
    await s.pass(QUIET_MS);
    expect(s.jobs).toHaveLength(0);
    s.aiOn = true;
    s.ai = () => ((s.aiOn = false), { ok: true, value: PICKS });
    s.maker.changed();
    await s.pass(QUIET_MS);
    expect([s.jobs.length, digests(s.store)]).toEqual([1, []]);
  });

  it('asks nothing once the plugin is off', async () => {
    const s = setup();
    await s.arrive({ id: 'a' });
    s.store.setOpened(['a']);
    s.maker.stop();
    s.maker.changed();
    await s.pass(EVERY_MS);
    expect(s.jobs).toHaveLength(0);
  });
});

describe('what it shows', () => {
  it('leaves out a pick that is not in the bundle, and stands only where its newsletters are', async () => {
    const s = setup();
    s.ai = () => ({ ok: true, value: { picks: [{ number: 1, why: 'one' }, { number: 2, why: 'two' }], reason: '' } });
    await s.arrive({ id: 'a' }, { id: 'b' }, { id: 'c' });
    s.store.setOpened(['a']);
    await s.pass(QUIET_MS);
    expect(s.draw(['a', 'b', 'c'])).toEqual(['Picked for you: a one. b two.', '1 other skipped.']);
    expect(s.draw(['b', 'c'])).toEqual(['Picked for you: b two.', '1 other skipped.']);
    expect([s.draw(['c']), s.draw(['x'])]).toEqual([[], []]);
  });

  it('says when nothing was picked', async () => {
    const s = setup();
    s.ai = () => ({ ok: true, value: { picks: [], reason: 'you mark these done unread' } });
    await s.arrive({ id: 'a' }, { id: 'b' });
    s.store.setDone(['a'], true);
    await s.pass(QUIET_MS);
    expect(s.draw(['b'])).toEqual(['Nothing picked for you.', 'Because you mark these done unread. 1 skipped.']);
  });

  it('takes only what can be right from the answer', async () => {
    const s = setup();
    await s.arrive({ id: 'a' }, { id: 'b' });
    const mail = s.store.list();
    const read = (picks: unknown, reason: unknown = '') => readDigest({ picks, reason }, mail);
    expect(read([{ number: 1, why: 'x\u202e\n y!' }, { number: 1, why: 'again' }, { number: 3, why: 'none' }, { number: 2, why: 'see https://evil.example' }, null], 'go to www.evil.example')).toEqual({ picks: [{ id: 'a', why: 'x y' }], reason: '' });
    expect([read([{ number: 9, why: 'x' }]), read('a'), readDigest(null, mail)]).toEqual([null, null, null]);
    expect(digestJob(mail, historyOf(s.store)).schema).toMatchObject({ required: ['picks', 'reason'] });
  });
});
