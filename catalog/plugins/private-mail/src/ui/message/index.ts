// The message screen: a placeholder until HELENITEEX-226. Draws the message sections.
import { ui } from 'helenite';
import type PrivateMailPlugin from '../../main';
import type { ScreenContext } from '../../screen';

export function setup(_plugin: PrivateMailPlugin): void {}

export function drawMessage(el: HTMLElement, ctx: ScreenContext): void {
  ui.emptyState(el, 'A message shows here.');
  ctx.slots.message.draw(el, { id: ctx.route.id ?? '', go: ctx.go, redraw: ctx.redraw });
}
