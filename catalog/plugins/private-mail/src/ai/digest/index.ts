// The newsletter digest: one under the newest Newsletters bundle, picked from what the user did with newsletters here.
import type PrivateMailPlugin from '../../main';
import { hasClaude, whenUp } from '../../others';
import { historyOf } from './history';
import { DigestMaker } from './maker';
import { drawDigest } from './section';

export function setup(plugin: PrivateMailPlugin): void {
  const { mailbox } = plugin;
  const maker = new DigestMaker({
    store: () => mailbox.store,
    aiOn: () => plugin.mailSettings.aiOn,
    runAi: (job) => plugin.runAi(job),
    ready: whenUp(plugin, () => hasClaude(plugin)),
  });
  plugin.register(mailbox.onChange(() => maker.changed()));
  plugin.register(() => maker.stop());
  maker.changed();

  // Reading all mail is slow in a large mailbox, and once there is history there always is.
  let known = false;
  const hasHistory = () => (known ||= !!mailbox.store && historyOf(mailbox.store).size > 0);
  plugin.slots.newsletters.add({ id: 'digest', order: 10, draw: (el, ctx) => drawDigest(el, { store: mailbox.store, aiOn: plugin.mailSettings.aiOn, hasHistory }, ctx) });
}
