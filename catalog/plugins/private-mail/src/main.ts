// Private Mail: an inbox for a private address in Helenite (design: "Designs/Private Mail.md"). This file only registers.
// Each part of the plugin has a `setup` in its own folder, so work on one does not touch another.
import { Plugin, type WorkspaceLeaf } from 'obsidian';
import { setup as setupAi } from './ai/digest';
import { setup as setupRunner, type RunAi } from './ai/run';
import { setup as setupSteps } from './ai/steps';
import { setup as setupCommands } from './commands';
import type { Route } from './route';
import type { MessageContext, NewslettersContext, Slots } from './screen';
import { setup as setupSend } from './send';
import type { Outbox } from './send/outbox';
import { Slot } from './slots';
import { setup as setupStore } from './store';
import type { Mailbox } from './store/mailbox';
import type { MailSettings } from './store/settings';
import { setup as setupSync } from './sync';
import type { Fetcher } from './sync/fetcher';
import { setup as setupCompose } from './ui/compose';
import { setup as setupInbox } from './ui/inbox';
import { setup as setupMessage } from './ui/message';
import { setup as setupSettings } from './ui/settings';
import type { SettingsModel } from './ui/settings/model';
import { PrivateMailView, VIEW_TYPE } from './view';
import { setup as setupWidget } from './widget';

export default class PrivateMailPlugin extends Plugin {
  readonly slots: Slots = { message: new Slot<MessageContext>(), row: new Slot<MessageContext>(), newsletters: new Slot<NewslettersContext>() };
  /** Set by `store` and `sync`, which are set up first. */
  mailbox!: Mailbox;
  mailSettings!: MailSettings;
  fetcher!: Fetcher;
  /** Set by `send`. */
  outbox!: Outbox;
  /** Set by `ai/run`: the only way to a model. */
  runAi!: RunAi;
  /** Set by `ui/settings`: the addresses, filters and forwarding at helenite.app, and the filters that wait for approval. */
  settingsModel!: SettingsModel;

  async onload(): Promise<void> {
    this.addRibbonIcon('mail', 'Private Mail', () => void this.openView());
    this.addCommand({ id: 'open', name: 'Open Private Mail', callback: () => void this.openView() });
    // `commands` and `steps` are before `sync`: they must hear of the first message too.
    const parts = [setupStore, setupRunner, setupCommands, setupSteps, setupSync, setupInbox, setupMessage, setupCompose, setupSend, setupSettings, setupAi, setupWidget];
    for (const setup of parts) await setup(this);
    // Last: a view that Helenite restores is drawn at once, and needs the mail.
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new PrivateMailView(leaf, this));
  }

  async saveMailSettings(): Promise<void> {
    await this.saveData(this.mailSettings);
  }

  /** Makes this the project that fetches mail: for "Keep mail here", and when an address is turned on here. */
  keepMailHere(): Promise<void> {
    this.mailbox.claim();
    return this.fetcher.run();
  }

  /** Shows the view, on the given screen if one is named. */
  async openView(route?: Route): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    const leaf = existing ?? this.app.workspace.getLeaf('tab');
    if (!existing || route) await leaf.setViewState({ type: VIEW_TYPE, active: true, state: { ...(route ?? { screen: 'inbox' }) } });
    this.app.workspace.revealLeaf(leaf);
  }
}
