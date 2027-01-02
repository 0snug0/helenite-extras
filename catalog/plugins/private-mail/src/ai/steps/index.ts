// Suggested next steps: up to three under a message, from a fixed list, each run only by a click.
import { ui } from 'helenite';
import { TFile } from 'obsidian';
import type PrivateMailPlugin from '../../main';
import { hasClaude, whenUp } from '../../others';
import type { MessageContext } from '../../screen';
import { MESSAGE_ORDER } from '../../slots';
import { freePath } from '../../ui/message/attachments';
import { Clicks } from './clicks';
import { Maker } from './maker';
import { RECEIPTS } from './note';
import { drawSteps } from './section';

export function setup(plugin: PrivateMailPlugin): void {
  const { vault, workspace } = plugin.app;
  const common = { store: () => plugin.mailbox.store, settings: () => plugin.mailSettings, runAi: ((job) => plugin.runAi(job)) as typeof plugin.runAi };
  const file = (path: string) => {
    const found = vault.getAbstractFileByPath(path);
    return found instanceof TFile ? found : null;
  };
  const maker = new Maker({ ...common, ready: whenUp(plugin, () => hasClaude(plugin)) });
  const clicks = new Clicks({
    ...common,
    open: (url) => void window.open(url),
    notes: {
      exists: (path) => !!file(path),
      create: async (name, text) => (await vault.create(await freePath(plugin.app, RECEIPTS, name), text)).path,
      open: async (path) => {
        const note = file(path);
        if (note) await workspace.getLeaf('tab').openFile(note);
      },
    },
    say: (text) => void ui.notice(text, { kind: 'error' }),
    offer: (route) => void ui.notice('The reply is drafted', { kind: 'success', action: { text: 'Open the draft', onClick: () => void plugin.openView(route) } }),
  });
  plugin.register(plugin.mailbox.onArrive((id) => void maker.arrived(id)));
  plugin.register(() => (maker.stop(), clicks.stop()));

  const draw = (el: HTMLElement, ctx: MessageContext) =>
    drawSteps(el, { store: plugin.mailbox.store, aiOn: plugin.mailSettings.aiOn, town: plugin.mailSettings.town, clicks, noteExists: (path) => !!file(path) }, ctx);
  plugin.slots.message.add({ id: 'suggestions', order: MESSAGE_ORDER.suggestions, draw });
  plugin.slots.row.add({
    id: 'suggestions', order: MESSAGE_ORDER.suggestions,
    // A search also finds mail that is done: there is no next step for it in the list.
    draw: (el, ctx) => void (plugin.mailbox.store?.get(ctx.id)?.doneAt === null && draw(el, ctx)),
  });
}
