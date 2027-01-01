// The inbox screen: a placeholder until HELENITEEX-226. Draws the Newsletters slot.
import { ui } from 'helenite';
import type PrivateMailPlugin from '../../main';
import type { ScreenContext } from '../../screen';

export function setup(_plugin: PrivateMailPlugin): void {}

export function drawInbox(el: HTMLElement, ctx: ScreenContext): void {
  const bar = el.createDiv({ cls: 'private-mail-bar' });
  ui.button(bar, { icon: 'sliders-horizontal', label: 'Filters and addresses', variant: 'icon', onClick: () => ctx.go({ screen: 'settings' }) });
  ui.button(bar, { icon: 'plus', label: 'New message', variant: 'icon', onClick: () => ctx.go({ screen: 'compose' }) });
  ui.listRow(el, { title: 'Sample message', icon: 'mail', chevron: true, onClick: () => ctx.go({ screen: 'message', id: 'sample' }) });
  ctx.slots.newsletters.draw(el, { go: ctx.go, redraw: ctx.redraw });
}
