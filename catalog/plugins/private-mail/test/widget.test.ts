// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import type { Message } from '../src/store/types';
import { Fetcher } from '../src/sync/fetcher';
import { drawWidget } from '../src/widget/draw';
import { widgetState, type WidgetFacts } from '../src/widget/state';
import { AUTH, fail, FakeRelay, folder, project } from './helpers';

// Obsidian's additions to elements, as far as the widget and its card use them.
type Opts = { cls?: string; text?: string; attr?: Record<string, string> };
const make = (tag?: string) =>
  function (this: HTMLElement, a?: unknown, b?: unknown): HTMLElement {
    const o = ((tag ? a : b) ?? {}) as Opts;
    const el = this.appendChild(document.createElement(tag ?? (a as string)));
    if (o.cls) el.className = o.cls;
    if (o.text) el.textContent = o.text;
    for (const [k, v] of Object.entries(o.attr ?? {})) el.setAttribute(k, v);
    return el;
  };
Object.assign(HTMLElement.prototype, {
  createEl: make(), createDiv: make('div'), createSpan: make('span'),
  empty(this: HTMLElement) { this.replaceChildren(); },
  addClass(this: HTMLElement, ...c: string[]) { this.classList.add(...c); },
  toggleClass(this: HTMLElement, c: string, on: boolean) { this.classList.toggle(c, on); },
  setText(this: HTMLElement, t: string) { this.textContent = t; },
});

const NOW = new Date(2027, 0, 1, 12).getTime();
const mail = (id: string, more: Partial<Message> = {}): Message => ({
  id, sentTo: 'lugo@helenite.app', envelopeFrom: '', at: NOW - 3_600_000, size: 1, auth: AUTH, messageId: null, inReplyTo: null, references: [],
  autoSubmitted: [], from: [{ name: 'Maya', address: 'maya@example.com' }], to: [], cc: [], date: null, subject: 'Hi', text: '', list: false, unreadable: false,
  spam: false, unforwarded: false, bundle: null, threadId: '', pinned: false, snoozedUntil: null, doneAt: null, openedAt: null, ...more,
});
const facts = (more: Partial<WidgetFacts> = {}): WidgetFacts => ({
  home: { state: 'here' }, error: '', check: { state: 'ok', message: '', checkedAt: NOW }, addressesOn: 1, hasMail: true,
  open: [], isCommand: () => false, now: NOW, ...more,
});

describe('what the widget says', () => {
  it('counts the unread mail of the inbox and shows the newest', () => {
    const open = [
      mail('old', { at: NOW - 7_200_000 }), mail('new', { at: NOW - 60_000 }), mail('read', { openedAt: 1, at: NOW }),
      mail('later', { at: NOW, snoozedUntil: NOW + 1000 }), mail('cmd', { at: NOW }),
    ];
    const s = widgetState(facts({ open, isCommand: (id) => id === 'cmd' }));
    expect([s.title, s.latest?.id, s.note]).toEqual(['2 unread', 'new', '']);
  });

  it('has its empty states', () => {
    expect(widgetState(facts())).toEqual({ title: 'No unread mail', latest: null, note: '' });
    expect(widgetState(facts({ hasMail: false, addressesOn: 0 })).note).toBe('No address is on yet.');
    expect(widgetState(facts({ hasMail: false, home: { state: 'none' } })).note).toBe('No project keeps your mail yet.');
  });

  it('says that helenite.app cannot be reached, and when it last checked', () => {
    const check = { state: 'offline' as const, message: 'x', checkedAt: NOW };
    expect(widgetState(facts({ check, open: [mail('a')] }))).toMatchObject({ title: '1 unread', note: expect.stringMatching(/^helenite\.app cannot be reached\. Last checked .+\.$/) });
    expect(widgetState(facts({ check, hasMail: false })).note).toContain('cannot be reached');
  });
});

describe('the widget', () => {
  it('follows the store, fetches nothing and opens the inbox', async () => {
    const relay = new FakeRelay();
    const mailbox = project(folder(), 'one', relay.relay);
    mailbox.claim();
    const open = vi.fn();
    const el = document.body.appendChild(document.createElement('div'));
    const stop = drawWidget(el, mailbox, open);
    expect(relay.calls).toEqual([]);

    relay.put('Your receipt');
    await new Fetcher(mailbox).run();
    expect(el.textContent).toContain('1 unread');
    expect(el.textContent).toContain('Maya');
    expect(el.textContent).toContain('Your receipt');

    relay.before = () => { throw fail('offline'); };
    await new Fetcher(mailbox).run();
    expect(el.textContent).toContain('cannot be reached');

    const root = el.querySelector<HTMLElement>('[role="button"]')!;
    root.click();
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(open).toHaveBeenCalledTimes(2);
    stop();
    mailbox.close();
  });
});
