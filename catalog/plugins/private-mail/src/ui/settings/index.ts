// Settings, and the Spam and Commands lists: placeholders until HELENITEEX-228.
import { ui } from 'helenite';
import type PrivateMailPlugin from '../../main';
import type { ScreenContext } from '../../screen';

export function setup(_plugin: PrivateMailPlugin): void {}

export function drawSettings(el: HTMLElement, ctx: ScreenContext): void {
  ui.listRow(el, { title: 'Spam', icon: 'shield-alert', chevron: true, onClick: () => ctx.go({ screen: 'spam' }) });
  ui.listRow(el, { title: 'Commands', icon: 'terminal', chevron: true, onClick: () => ctx.go({ screen: 'commands' }) });
}

export function drawSpam(el: HTMLElement, _ctx: ScreenContext): void {
  ui.emptyState(el, 'Spam is listed here.');
}

export function drawCommands(el: HTMLElement, _ctx: ScreenContext): void {
  ui.emptyState(el, 'Commands are listed here.');
}
