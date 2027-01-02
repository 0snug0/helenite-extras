// The account-type entry (`helenite.accounts.main`): a Resend key, kept in the keychain by Helenite. It loads in every window
// while the plugin is on for all projects. A request carries `{{secret:KEY}}`, which Helenite's main process fills in.
import { Plugin } from 'obsidian';
import { ui } from 'helenite';
import { checkKey } from './send/check-key';
import { API, type ResendAnswer, type ResendMail, type ResendRequest } from './send/resend';

interface Calls { fetch(r: { url: string; method: string; headers: Record<string, string>; body?: string }): Promise<ResendAnswer> }

/**
 * The mail as JSON, with no `{{` in it: Helenite fills placeholders in a body too, so a mail that quotes `{{secret:KEY}}` would
 * carry the key to whoever gets it. In JSON two braces together are only ever inside a text, where `\\u007b` is the same brace.
 */
export const bodyOf = (mail: ResendMail): string => JSON.stringify(mail).replace(/\{(?=\{)/g, '\\u007b');

export const methods = {
  async send(_account: unknown, ctx: Calls, { once, mail }: ResendRequest): Promise<ResendAnswer> {
    const { status, text } = await ctx.fetch({
      url: `${API}/emails`,
      method: 'POST',
      headers: { authorization: 'Bearer {{secret:KEY}}', 'content-type': 'application/json', 'user-agent': 'Helenite-Private-Mail/0.1', 'idempotency-key': once },
      body: bodyOf(mail),
    });
    return { status, text };
  },
};

function connect(el: HTMLElement, ctx: { accountId?: string; save(o: object): Promise<unknown> }): void {
  el.createEl('p', { text: 'Make a key at Resend with “Sending access”, after you verified a domain of your own there.' });
  ui.button(el.createEl('p'), { text: 'Open Resend’s key page', icon: 'arrow-up-right', onClick: () => void window.open('https://resend.com/api-keys') });
  const field = ui.field(el, { label: 'Key', hint: 'Kept in your keychain. No project or agent can read it.', fill: true });
  const input = ui.textInput(field.control, { secret: true, placeholder: 're_…', onInput: () => field.setError(null) });
  const save = ui.button(el, { text: ctx.accountId ? 'Save' : 'Connect', variant: 'primary', onClick: async () => {
    const key = input.value.trim();
    if (!key) return field.setError('Paste the key.');
    save.setBusy(true);
    try {
      await checkKey(key);
      await ctx.save({ identity: 'resend', label: 'Resend', secrets: { KEY: key }, held: ['mail.send'] });
    } catch (e) {
      field.setError((e as Error).message);
    } finally {
      save.setBusy(false);
    }
  } });
}

export default class PrivateMailAccounts extends Plugin {
  onload(): void {
    this.registerAccountType({ type: 'resend', name: 'Resend', description: 'A key that sends the mail you write in Private Mail', icon: 'send', connect, methods });
  }
}
