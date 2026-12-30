import { ui } from 'helenite';
import type { Source } from '../pack';

/** Said wherever an app with its own Worker is about to go online. */
export function ownSignIn(parent: HTMLElement, source: Source): void {
  ui.callout(parent, { tone: 'warning', text: `${source.name}’s own code decides who can open it. Deploy adds no sign-in and does not check it.` });
}
