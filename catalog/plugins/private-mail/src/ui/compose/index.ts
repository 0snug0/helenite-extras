// Writing a message: a placeholder until HELENITEEX-227.
import { ui } from 'helenite';
import type PrivateMailPlugin from '../../main';
import type { ScreenContext } from '../../screen';

export function setup(_plugin: PrivateMailPlugin): void {}

export function drawCompose(el: HTMLElement, _ctx: ScreenContext): void {
  ui.emptyState(el, 'A new message is written here.');
}
