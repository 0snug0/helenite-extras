// The settings screen: the way to the Spam and Commands lists, and a card for each thing to set.
import { ui } from 'helenite';
import type PrivateMailPlugin from '../../main';
import type { ScreenContext, ScreenHandle } from '../../screen';
import { drawAddresses, drawStates } from './addresses';
import { drawFilters, drawForward } from './filters';
import { commandsIn, spamIn } from './lists';
import { SettingsModel } from './model';
import { region, type CardContext } from './parts';
import { drawAi, drawCommandsCard, drawSending } from './sending';

export { drawCommands, drawSpam } from './lists';

export function setup(plugin: PrivateMailPlugin): void {
  plugin.settingsModel = new SettingsModel(plugin);
}

export function drawSettings(el: HTMLElement, ctx: ScreenContext): ScreenHandle {
  const { plugin } = ctx;
  const model = plugin.settingsModel;
  // What went wrong on an earlier visit is over, but not an answer of the agent that came since.
  model.errors = { ...(model.errors.ask && { ask: model.errors.ask }) };
  let stopped = false;
  const page = el.createDiv({ cls: 'private-mail-column private-mail-settings' });
  const card: CardContext = { ...ctx, model, stopped: () => stopped };

  const states = drawStates(page, card);
  const lists = region(page);
  const drawLists = () => {
    const { store } = plugin.mailbox;
    const spam = store ? spamIn(store).length : 0;
    const commands = store ? commandsIn(store).length : 0;
    lists([spam, commands], (box) => {
      const group = box.createDiv({ cls: 'private-mail-group' });
      ui.listRow(group, { title: 'Spam', icon: 'shield-alert', meta: String(spam), chevron: true, onClick: () => ctx.go({ screen: 'spam' }) }).dataset.key = 'spam';
      ui.listRow(group, { title: 'Commands', icon: 'terminal', meta: String(commands), chevron: true, onClick: () => ctx.go({ screen: 'commands' }) }).dataset.key = 'commands';
    });
  };
  const parts = [states, drawLists, drawAddresses(page, card), drawFilters(page, card), drawForward(page, card), drawCommandsCard(page, card)];
  const sending = drawSending(page, card);
  parts.push(sending.refresh, drawAi(page, card));

  const refresh = () => {
    if (!stopped) for (const part of parts) part();
  };
  const load = () => {
    void model.load();
    void sending.load();
  };
  // The user signs in, or connects an account, in the Settings window, and comes back.
  const win = el.ownerDocument.defaultView;
  win?.addEventListener('focus', load);
  const off = model.onChange(refresh);
  refresh();
  load();
  return {
    refresh,
    stop: () => {
      // A field that is left by leaving the screen is saved too.
      const at = el.ownerDocument.activeElement as HTMLElement | null;
      if (at && el.contains(at)) at.blur();
      stopped = true;
      off();
      win?.removeEventListener('focus', load);
    },
  };
}
