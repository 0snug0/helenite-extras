// Commands by email: `ticket:` in the subject files a ticket, anything else asks the agent, and the answer is emailed back.
import type { FileSystemAdapter } from 'obsidian';
import type PrivateMailPlugin from '../main';
import { MESSAGE_ORDER } from '../slots';
import { Commands } from './runner';
import { drawAnswers, drawThread } from './sections';
import { canFile } from './ticket';

/** How long a command waits after a start for the work queue and Claude Code. Mail is fetched before other plugins are up. */
const START_MS = 30_000;

type Plugins = { getPlugin(id: string): unknown } | undefined;

export function setup(plugin: PrivateMailPlugin): void {
  const other = (id: string) => (plugin.app as unknown as { plugins?: Plugins }).plugins?.getPlugin(id) ?? null;
  const queue = () => other('core-work-queue');
  const up = () => canFile(queue()) && !!(other('core-terminal') as { harnesses?: { get(id: string): unknown } } | null)?.harnesses?.get('claude');
  const ready = new Promise<void>((resolve) => {
    plugin.app.workspace.onLayoutReady(() => {
      if (up()) return resolve();
      const until = Date.now() + START_MS;
      const timer = window.setInterval(() => {
        if (!up() && Date.now() < until) return;
        window.clearInterval(timer);
        resolve();
      }, 500);
      plugin.registerInterval(timer);
    });
  });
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
