// Commands by email: `ticket:` in the subject files a ticket, anything else asks the agent, and the answer is emailed back.
import type { FileSystemAdapter } from 'obsidian';
import type PrivateMailPlugin from '../main';
import { hasClaude, otherPlugin, whenUp } from '../others';
import { MESSAGE_ORDER } from '../slots';
import { Commands } from './runner';
import { drawAnswers, drawThread } from './sections';
import { canFile } from './ticket';

export function setup(plugin: PrivateMailPlugin): void {
  const queue = () => otherPlugin(plugin, 'core-work-queue');
  const ready = whenUp(plugin, () => canFile(queue()) && hasClaude(plugin));
  const commands = new Commands({
    store: () => plugin.mailbox.store,
    settings: () => plugin.mailSettings,
    relay: () => plugin.mailbox.relay,
    runAi: (job) => plugin.runAi(job),
    queue,
    project: { cwd: (plugin.app.vault.adapter as FileSystemAdapter).getBasePath(), configDir: plugin.app.vault.configDir },
    ready,
  });
  plugin.register(plugin.mailbox.onArrive((id) => void commands.arrived(id)));
  plugin.register(() => commands.stop());

  const store = () => plugin.mailbox.store;
  plugin.slots.message.add({ id: 'answers', order: MESSAGE_ORDER.answers, draw: (el, ctx) => drawAnswers(el, store(), ctx, queue()) });
  plugin.slots.message.add({ id: 'thread', order: MESSAGE_ORDER.thread, draw: (el, ctx) => drawThread(el, store(), ctx) });
}
