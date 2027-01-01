// What was written about a message, on its screen: drafts that wait, and what was sent.
import { ui } from 'helenite';
import type PrivateMailPlugin from '../../main';
import type { MessageContext } from '../../screen';
import { draftsOf, type Draft } from '../../send/drafts';
import { recipients } from '../../send/text';
import { shortTime } from '../words';

/** A draft in Gmail is never said to be sent: Helenite cannot know. */
export function writtenLine(d: Draft): { title: string; icon: string } {
  const what = d.kind === 'forward' ? 'Forward' : 'Reply';
  if (d.state === 'draft') return { title: `${what}, not sent yet`, icon: 'pencil' };
  if (d.state === 'gmail') return { title: `${what}, a draft in your Gmail`, icon: 'mail' };
  return { title: `${what} sent to ${recipients(d.to).addresses.join(', ')}`, icon: 'send' };
}

export function drawWritten(el: HTMLElement, plugin: PrivateMailPlugin, ctx: MessageContext): void {
  const { store } = plugin.mailbox;
  const drafts = store ? draftsOf(store, ctx.id) : [];
  if (!drafts.length) return;
  const group = el.createDiv({ cls: 'private-mail-group' });
  for (const d of drafts) {
    const { title, icon } = writtenLine(d);
    ui.listRow(group, {
      title, icon, meta: shortTime(d.updatedAt, Date.now()), sub: d.text.trim().split('\n', 1)[0] || undefined, chevron: true,
      onClick: () => ctx.go({ screen: 'compose', id: d.id }),
    });
  }
}
