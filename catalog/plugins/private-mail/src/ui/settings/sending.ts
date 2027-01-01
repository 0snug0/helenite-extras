// The cards whose settings are kept in this project: who may send commands, how mail to other people goes out, and AI.
import { ui, type GmailAccount } from 'helenite';
import { accountsOf } from '../../send';
import { RESEND_TYPE } from '../../send/resend';
import { fromAddress, recipients } from '../../send/text';
import type { SendSettings } from '../../store/settings';
import { ACCOUNTS, openSettings } from '../open-settings';
import { problemOf } from './model';
import { addField, hint, iconButton, item, region, undo, type CardContext, type Refresh } from './parts';

export function drawCommandsCard(parent: HTMLElement, { plugin, model }: CardContext): Refresh {
  const card = ui.card(parent, { title: 'Commands' });
  const senders = () => plugin.mailSettings.senders;
  addField(card, {
    label: 'Add an address that may send commands', field: 'Your own address', placeholder: 'you@gmail.com',
    prefill: () => {
      const to = model.info?.send?.to.toLowerCase();
      return to && !senders().includes(to) ? to : '';
    },
    onAdd: async (text) => {
      const { addresses, wrong } = recipients(text);
      const [one, more] = addresses;
      if (wrong !== null || !one || more) return 'Type one whole email address.';
      const sender = one.toLowerCase();
      if (!senders().includes(sender)) await model.save({ senders: [...senders(), sender] });
      return null;
    },
  });
  const draw = region(card.body);
  return () => {
    const { info, problem } = model;
    const { aiOn } = plugin.mailSettings;
    draw([senders(), info && info.send?.to, !!problem, aiOn], (el) => {
      hint(el, senders().length ? 'Only from:' : 'No address may send commands yet.');
      for (const sender of senders()) {
        iconButton(item(el, { text: sender }), `remove ${sender}`, 'trash-2', `Remove ${sender}`, async () => {
          const before = senders();
          await model.save({ senders: before.filter((s) => s !== sender) });
          undo(`${sender} removed`, () => model.save({ senders: [...new Set([...senders(), sender])] }));
        });
      }
      hint(el, '“ticket:” in the subject files a ticket; anything else asks the agent');
      if (info?.send) hint(el, `Answers go to ${info.send.to}`);
      else if (info || problem) hint(el, 'Answers cannot be emailed now');
      if (!aiOn) ui.callout(el, { text: 'AI is off, so no command runs.' });
    });
  };
}

const VIA: { value: SendSettings['via']; text: string }[] = [
  { value: 'none', text: 'Not set up' },
  { value: 'resend', text: 'Resend (your key)' },
  { value: 'gmail', text: 'Your Gmail (opens a draft)' },
];

type Ready = { keys: number; gmail: GmailAccount[] } | { problem: string } | null;

export function drawSending(parent: HTMLElement, ctx: CardContext): { refresh: Refresh; load(): Promise<void> } {
  const { plugin, model } = ctx;
  const card = ui.card(parent, { title: 'Sending' });
  const send = () => plugin.mailSettings.send;
  const save = (change: Partial<SendSettings>) => {
    // The outbox holds no copy, and reads it as it is when a message goes out.
    void model.save({ send: { ...send(), ...change } });
  };
  /** Null: not looked up yet. */
  let ready: Ready = null;
  const via = ui.field(card.body, { label: 'For new messages and replies to other people', fill: true });
  const choice = ui.dropdown(via.control, { options: VIA, value: send().via, onChange: (v) => save({ via: v }) });
  const draw = region(card.body);
  const toAccounts = (text: string) => ({ text, onClick: () => openSettings(plugin, ACCOUNTS) });

  const drawResend = (el: HTMLElement, keys: number) => {
    if (!keys) ui.callout(el, { tone: 'warning', text: 'Add your Resend key under Settings → Accounts.', action: toAccounts('Add a key') });
    const field = ui.field(el, { label: 'From address', hint: 'On your own domain, which Resend has verified', fill: true });
    const check = () => {
      const from = send().resendFrom ? fromAddress(send().resendFrom) : null;
      field.setError(from && 'problem' in from ? from.problem : null);
    };
    const input = ui.textInput(field.control, { value: send().resendFrom, placeholder: 'you@your-domain.com', onInput: () => field.setError(null) });
    input.addEventListener('change', () => (save({ resendFrom: input.value.trim() }), check()));
    check();
  };

  const drawGmail = (el: HTMLElement, accounts: GmailAccount[]) => {
    const { account } = send();
    const used = accounts.find((a) => a.id === account || a.label === account) ?? (accounts.length === 1 && !account ? accounts[0] : undefined);
    if (!accounts.length) return void ui.callout(el, { tone: 'warning', text: 'No Google account here may make drafts. Connect yours under Settings → Accounts.', action: toAccounts('Connect') });
    if (accounts.length > 1 || !used) {
      const field = ui.field(el, { label: 'Account for the drafts', fill: true });
      const options = accounts.map((a) => ({ value: a.id, text: a.address || a.label }));
      const pick = ui.dropdown(field.control, { options: used ? options : [{ value: '', text: 'Choose an account' }, ...options], value: used?.id ?? '', onChange: (v) => save({ account: v }) });
      pick.el.dataset.key = 'account';
    } else hint(el, `Drafts are made in ${used.address || used.label}`);
    if (used?.needsReconnect) ui.callout(el, { tone: 'warning', text: 'This account has to be connected again.', action: toAccounts('Reconnect') });
  };

  const refresh = () => {
    const { via: now, account } = send();
    choice.setValue(now);
    draw([now, account, ready], (el) => {
      if (now === 'none') return;
      if (!ready) return void ui.loadingState(el, 'Loading…');
      if ('problem' in ready) return void ui.callout(el, { tone: 'danger', text: ready.problem, action: { text: 'Try again', onClick: () => load() } });
      if (now === 'resend') drawResend(el, ready.keys);
      else drawGmail(el, ready.gmail);
    });
  };

  async function load(): Promise<void> {
    try {
      const accounts = accountsOf(plugin);
      const [keys, gmail] = await Promise.all([accounts.list(RESEND_TYPE), accounts.gmail.accounts()]);
      ready = { keys: keys.length, gmail };
    } catch (e) {
      ready = { problem: problemOf(e).message };
    }
    if (!ctx.stopped()) refresh();
  }
  return { refresh, load };
}

export function drawAi(parent: HTMLElement, { plugin, model }: CardContext): Refresh {
  const card = ui.card(parent, { title: 'AI' });
  const toggle = ui.toggle(card.body, {
    value: plugin.mailSettings.aiOn,
    label: 'The agent reads mail',
    hint: 'The text of your mail goes to your model provider',
    onChange: (aiOn) => void model.save({ aiOn }),
  });
  const field = ui.field(card.body, { label: 'Your town', hint: 'Used only in look-ups, such as restaurants near you', fill: true });
  const town = ui.textInput(field.control, { value: plugin.mailSettings.town });
  town.addEventListener('change', () => void model.save({ town: town.value.trim() }));
  return () => toggle.setValue(plugin.mailSettings.aiOn);
}
