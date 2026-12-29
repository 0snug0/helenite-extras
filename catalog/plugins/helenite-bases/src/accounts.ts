// The account-type entry (`helenite.accounts.main`): a Cloudflare API token that may use D1, kept in the keychain by
// Helenite. It loads in every window while the plugin is on for all projects. Requests carry `{{secret:TOKEN}}`, which
// Helenite fills in, so the token never reaches a view.
import { Plugin } from 'obsidian';
import { ui } from 'helenite';
import { accountsOf } from './check-token';
import { PERMISSION, requestUrl, TOKEN_PAGE, type ApiRequest } from './token';

interface Stored { config?: Record<string, unknown> }
interface Calls { fetch(r: { url: string; method: string; headers: Record<string, string>; body?: string }): Promise<{ status: number; text: string }> }

const accountId = (a: Stored) => String(a.config?.accountId ?? '');

export const methods = {
  async account(a: Stored) {
    return { id: accountId(a), name: String(a.config?.accountName ?? '') };
  },
  async request(a: Stored, ctx: Calls, r: ApiRequest) {
    const res = await ctx.fetch({
      url: requestUrl(r, accountId(a)),
      method: r.method,
      headers: { authorization: 'Bearer {{secret:TOKEN}}', ...(r.body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(r.body === undefined ? {} : { body: JSON.stringify(r.body) }),
    });
    return { status: res.status, text: res.text };
  },
};

function connect(el: HTMLElement, ctx: { accountId?: string; save(o: object): Promise<unknown> }): void {
  el.createEl('p', { text: 'Your online rows are kept in your own Cloudflare account. Make an API token there with this one permission:' });
  el.createEl('ul').createEl('li', { text: PERMISSION });
  ui.button(el.createEl('p'), { text: 'Open Cloudflare’s token page', icon: 'arrow-up-right', onClick: () => void window.open(TOKEN_PAGE) });
  const token = ui.field(el, { label: 'Token', hint: 'Kept in your keychain. No project or agent can read it.', fill: true });
  const input = ui.textInput(token.control, { secret: true, onInput: () => token.setError(null) });
  const pick = el.createDiv();
  let chosen = '';
  const save = ui.button(el, { text: ctx.accountId ? 'Save' : 'Connect', variant: 'primary', onClick: async () => {
    const value = input.value.trim();
    if (!value) return token.setError('Paste the token.');
    save.setDisabled(true);
    try {
      const all = await accountsOf(value);
      if (!all.length) throw new Error('This token reaches no account. Make it for the account you use.');
      const one = all.length === 1 ? all[0] : all.find((a) => a.id === chosen);
      if (!one) {
        pick.empty();
        const f = ui.field(pick, { label: 'Account', hint: 'The token reaches more than one.' });
        chosen = all[0]!.id;
        ui.dropdown(f.control, { label: 'Account', options: all.map((a) => ({ value: a.id, text: a.name })), value: chosen, onChange: (v) => (chosen = v) });
        return;
      }
      await ctx.save({ identity: one.id, label: `Cloudflare (${one.name})`, config: { accountId: one.id, accountName: one.name }, secrets: { TOKEN: value }, held: ['rows.manage'] });
    } catch (e) {
      token.setError((e as Error).message);
    } finally {
      save.setDisabled(false);
    }
  } });
}

export default class BasesAccounts extends Plugin {
  onload(): void {
    this.registerAccountType({ type: 'cloudflare', name: 'Cloudflare (Bases)', description: 'A token for the rows of your online bases', icon: 'table-2', connect, methods });
  }
}
