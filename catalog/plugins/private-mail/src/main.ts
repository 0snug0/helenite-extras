// Private Mail: an inbox for a private address in Helenite (design: "Designs/Private Mail.md"). This file only registers.
// Each part of the plugin has a `setup` in its own folder, so work on one does not touch another.
import { Plugin, type WorkspaceLeaf } from 'obsidian';
import { setup as setupAi } from './ai/digest';
import { setup as setupSteps } from './ai/steps';
import { setup as setupCommands } from './commands';
import type { Route } from './route';
import type { MessageContext, NewslettersContext, Slots } from './screen';
import { setup as setupSend } from './send';
import { Slot } from './slots';
import { setup as setupStore } from './store';
import { setup as setupSync } from './sync';
import { setup as setupCompose } from './ui/compose';
import { setup as setupInbox } from './ui/inbox';
import { setup as setupMessage } from './ui/message';
import { setup as setupSettings } from './ui/settings';
import { PrivateMailView, VIEW_TYPE } from './view';
import { setup as setupWidget } from './widget';

export default class PrivateMailPlugin extends Plugin {
  readonly slots: Slots = { message: new Slot<MessageContext>(), newsletters: new Slot<NewslettersContext>() };

  async onload(): Promise<void> {
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new PrivateMailView(leaf, this.slots));
    this.addRibbonIcon('mail', 'Private Mail', () => void this.openView());
    this.addCommand({ id: 'open', name: 'Open Private Mail', callback: () => void this.openView() });
    const parts = [setupStore, setupSync, setupInbox, setupMessage, setupCompose, setupSend, setupSettings, setupCommands, setupSteps, setupAi, setupWidget];
    for (const setup of parts) await setup(this);
  }

  /** Shows the view, on the given screen if one is named. */
  async openView(route?: Route): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    const leaf = existing ?? this.app.workspace.getLeaf('tab');
    if (!existing || route) await leaf.setViewState({ type: VIEW_TYPE, active: true, state: { ...(route ?? { screen: 'inbox' }) } });
    this.app.workspace.revealLeaf(leaf);
  }
}
