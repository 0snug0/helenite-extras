// @vitest-environment jsdom
// The compose screen with the real design-system parts, and fakes of Resend and Gmail.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type PrivateMailPlugin from '../src/main';
import type { Route } from '../src/route';
import type { ScreenContext, ScreenHandle } from '../src/screen';
import { forwardId, NEW, replyId, savedDraft } from '../src/send/drafts';
import { drawCompose } from '../src/ui/compose';
import { drawWritten } from '../src/ui/compose/written';
import { bodyOf } from '../src/accounts';
import { notices } from './stubs/helenite';
import { sendSetup, type SendSetup } from './send-helpers';


// What Obsidian adds to elements, as far as these screens use it.
Object.assign(HTMLElement.prototype, {
  createDiv(this: HTMLElement, o: { cls?: string; text?: string } = {}) {
    const el = this.appendChild(document.createElement('div'));
    if (o.cls) el.className = o.cls;
    if (o.text) el.textContent = o.text;
    return el;
  },
  addClass(this: HTMLElement, c: string) { this.classList.add(c); },
  empty(this: HTMLElement) { this.replaceChildren(); },
  toggle(this: HTMLElement, on: boolean) { this.style.display = on ? '' : 'none'; },
});

let s: SendSetup;
let screen: ScreenHandle;
let went: Route[];
let el: HTMLElement;
afterEach(() => {
  screen?.stop?.();
  s.mailbox.close();
  notices.length = 0;
});

const box = (label: string) => [...el.querySelectorAll('.hel-field')].find((f) => f.querySelector('label')!.textContent === label)!.querySelector<HTMLInputElement>('input, textarea')!;
const type = (label: string, value: string) => {
  box(label).value = value;
  box(label).dispatchEvent(new Event('input'));
};
const main = () => el.querySelector<HTMLButtonElement>('button.mod-cta')!;
const callouts = () => [...el.querySelectorAll('.hel-callout-text')].map((c) => c.textContent);
const plugin = () => ({ mailbox: s.mailbox, outbox: s.outbox, mailSettings: { send: s.settings }, openView: vi.fn() }) as unknown as PrivateMailPlugin;

async function open(id: string) {
  screen?.stop?.();
  went = [];
  el = document.body.appendChild(document.createElement('div'));
  screen = drawCompose(el, { plugin: plugin(), route: { screen: 'compose', id }, go: (r: Route) => void went.push(r), redraw: () => {} } as unknown as ScreenContext);
  await vi.waitFor(() => expect(el.textContent).not.toBe(''));
}

describe('the compose screen', () => {
  it('not set up: says so, keeps the draft, and opens the settings', async () => {
    s = await sendSetup();
    await open(replyId('maya'));
    expect([box('To').value, box('Subject').value, box('Message').value]).toEqual(['maya@example.com', 'Re: Dinner on Saturday?', '']);
    expect(callouts()).toEqual(['To write to other people, connect your Gmail or add a Resend key.']);
    expect(main().textContent).toBe('Set up sending');
    type('Message', 'Saturday works.');
    main().click();
    expect(went).toEqual([{ screen: 'settings' }]);
    await open(replyId('maya'));
    expect(box('Message').value).toBe('Saturday works.');
    expect([s.sent, s.drafts]).toEqual([[], []]);
  });

  it('keeps nothing of a reply in which nothing was typed', async () => {
    s = await sendSetup();
    await open(replyId('maya'));
    type('Message', 'x');
    screen.stop!();
    expect(savedDraft(s.store, replyId('maya'))).not.toBeNull();
    await open(replyId('maya'));
    type('Message', '');
    screen.stop!();
    expect(savedDraft(s.store, replyId('maya'))).toBeNull();
  });

  it('Resend: sends, and goes back to the message', async () => {
    s = await sendSetup({ via: 'resend', resendFrom: 'me@lugo.example' });
    await open(replyId('maya'));
    expect([main().textContent, callouts()]).toEqual(['Send', []]);
    main().click();
    expect([el.querySelector('.is-message .hel-field-error')!.textContent, s.sent]).toEqual(['Write a message.', []]);
    // A button takes no second click while the first is at work.
    await vi.waitFor(() => expect(main().disabled || main().classList.contains('is-busy')).toBe(false));
    type('Message', 'Saturday works.');
    main().click();
    await vi.waitFor(() => expect(went).toEqual([{ screen: 'message', id: 'maya' }]));
    expect(s.sent).toHaveLength(1);
    expect(notices).toEqual(['Sent to maya@example.com']);
  });

  it('shows a failure, with the draft kept', async () => {
    s = await sendSetup({ via: 'resend', resendFrom: 'me@lugo.example' });
    s.answer = () => ({ status: 429, text: '{"name":"daily_quota_exceeded","message":"You have exceeded your daily email sending quota."}' });
    await open(NEW);
    type('To', 'bob@example.com');
    type('Subject', 'Hi');
    type('Message', 'Hello');
    main().click();
    await vi.waitFor(() => expect(callouts()).toEqual(['Resend did not send it: You have exceeded your daily email sending quota.']));
    expect([went, box('Message').value, box('Message').disabled]).toEqual([[], 'Hello', false]);
    expect(savedDraft(s.store, NEW)).toMatchObject({ state: 'draft', to: 'bob@example.com', text: 'Hello' });
  });

  it('Gmail: opens a draft there, and shows it as a draft', async () => {
    s = await sendSetup({ via: 'gmail' });
    await open(forwardId('maya'));
    expect(main().textContent).toBe('Open in Gmail');
    type('To', 'bob@example.com');
    main().click();
    await vi.waitFor(() => expect(went).toHaveLength(1));
    expect([s.opened.length, notices]).toEqual([1, []]);
    await open(went[0]!.id!);
    expect(callouts()[0]).toMatch(/^This is a draft in your Gmail/);
    main().click();
    expect(s.opened).toHaveLength(2);
    const list = document.createElement('div');
    drawWritten(list, plugin(), { id: 'maya', go: () => {}, redraw: () => {} });
    expect(list.textContent).toContain('Forward, a draft in your Gmail');
    expect(list.textContent).not.toContain('sent');
  });
});

it('a mail that quotes the placeholder of the key does not get the key', () => {
  const mail = { from: 'a@b.example', to: ['c@d.example'], subject: '{{{secret:KEY}}}', text: 'x {{secret:KEY}} {{{{' };
  expect(bodyOf(mail)).not.toContain('{{');
  expect(JSON.parse(bodyOf(mail))).toEqual(mail);
});
