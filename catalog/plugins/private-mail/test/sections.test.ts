// @vitest-environment jsdom
// The answer and the thread on the message screen, with the sample mail.
import { expect, it } from 'vitest';
import { drawAnswers, drawThread } from '../src/commands/sections';
import type { Route } from '../src/route';
import { Fetcher } from '../src/sync/fetcher';
import { folder, project } from './helpers';
import { SAMPLES, toMail } from './seed-plugin/src/mails';
import { sampleRelay } from './seed-plugin/src/relay';
import { fillTables } from './seed-plugin/src/tables';

const make = (tag: string) =>
  function (this: HTMLElement, o: { cls?: string; text?: string } = {}) {
    const el = this.appendChild(document.createElement(tag));
    if (o.cls) el.className = o.cls;
    if (o.text) el.textContent = o.text;
    return el;
  };
Object.assign(HTMLElement.prototype, { createDiv: make('div'), createSpan: make('span'), addClass(this: HTMLElement, c: string) { this.classList.add(c); } });

it('shows what became of a command, and the rest of its thread', async () => {
  const box = project(folder(), 'p', sampleRelay(SAMPLES.map((s) => toMail(s)), 'you@gmail.com'));
  box.claim();
  await new Fetcher(box).run();
  fillTables(box.store!);
  const went: Route[] = [];
  const opened: string[] = [];
  const draw = (id: string) => {
    const el = document.createElement('div');
    const ctx = { id: `sample-${id}`, go: (r: Route) => void went.push(r), redraw: () => {} };
    drawAnswers(el, box.store, ctx, { openTicket: async (t: string) => (opened.push(t), true) });
    drawThread(el, box.store, ctx);
    return el;
  };
  const first = draw('command');
  expect(first.textContent).toMatch(/Answer.*Created DEMO-12\..*Emailed to your Google address.*In this thread.*You.*Which file is that button in\?.*Answer.*In src\/login/s);
  first.querySelector<HTMLElement>('[aria-label="Open DEMO-12"]')!.click();
  expect(opened).toEqual(['DEMO-12']);
  first.querySelector<HTMLElement>('.hel-list-row')!.click();
  expect(went).toEqual([{ screen: 'message', id: 'sample-command-reply' }]);
  expect(draw('ask-unsent').textContent).toContain('Not sent. You can send 50 messages a day. Try again tomorrow (UTC).');
  expect(draw('ask-running').textContent).toContain('Running');
  expect(draw('ask-stopped').textContent).toBe('Stopped before it finished.');
  expect(draw('maya').childNodes).toHaveLength(0);
  box.close();
});
