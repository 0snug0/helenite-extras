// The steps under a message, in the list and on its screen.
import { ui } from 'helenite';
import type { MessageContext } from '../../screen';
import type { MailStore } from '../../store/db';
import { linkText } from '../../ui/message/links';
import type { Clicks } from './clicks';
import { isoDay, isOver } from './kinds';
import { busyText, lookOf } from './look';
import { setResult, stepsOf } from './table';

export interface StepsView {
  store: MailStore | null;
  aiOn: boolean;
  town: string;
  clicks: Clicks;
  noteExists(path: string): boolean;
}

/** The section each screen drew last: it is out of the page once the user went to another screen. */
const drawn = new WeakMap<MessageContext['go'], HTMLElement>();

export function drawSteps(el: HTMLElement, { store, aiOn, town, clicks, noteExists }: StepsView, { id, go }: MessageContext): void {
  if (!store || !aiOn) return;
  const now = Date.now();
  const steps = stepsOf(store, id).filter((s) => !isOver(s.step, isoDay(now)));
  if (!steps.length) return;
  drawn.set(go, el);
  const row = el.createDiv({ cls: 'private-mail-steps' });
  for (const { id: step, step: s, result } of steps) {
    if (s.kind === 'lookup' && result) {
      const card = ui.card(el, { title: s.query, icon: 'search', compact: true });
      const actions = card.head.createDiv({ cls: 'private-mail-answer-actions' });
      ui.button(actions, { icon: 'x', label: 'Remove this result', variant: 'icon', onClick: () => setResult(store, step, null) });
      linkText(ui.threadText(card.body), result);
      continue;
    }
    const { text, tip } = lookOf(s, { now, town, saved: !!result && noteExists(result) });
    const busy = clicks.running.has(step);
    const button = ui.button(row, { icon: busy ? 'loader-circle' : 'sparkles', text: busy ? busyText(s) : text, onClick: () => void clicks.run(step, { go, here: () => !!drawn.get(go)?.isConnected }) });
    button.el.title = tip;
    button.el.dataset.step = String(step);
    button.setBusy(busy);
  }
  if (!row.hasChildNodes()) row.remove();
}
