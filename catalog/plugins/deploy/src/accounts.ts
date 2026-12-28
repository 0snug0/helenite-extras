// The account-type entry (`helenite.accounts.main`): a Cloudflare API token, kept in the keychain by Helenite. It loads in
// every window while the plugin is on for all projects. Requests carry `{{secret:TOKEN}}`, which Helenite fills in.
import { Plugin } from 'obsidian';
import { ui } from 'helenite';
import { API, DOMAIN_PERMISSIONS, PERMISSIONS, requestUrl, TOKEN_PAGE, type ApiRequest } from './cloudflare-token';
import { ask } from './http';

interface Stored { config?: Record<string, unknown> }
interface Calls { fetch(r: { url: string; method: string; headers: Record<string, string>; body?: string }): Promise<{ status: number; text: string; headers: Record<string, string> }> }

const accountId = (a: Stored) => String(a.config?.accountId ?? '');

/** The accounts a token can see. Throws when Cloudflare refuses the token. */
export async function accountsOf(token: string, request = ask): Promise<{ id: string; name: string }[]> {
  const res = await request(`${API}/accounts`, { authorization: `Bearer ${token}` });
  let said: any = null;
  try {
    said = JSON.parse(res.text);
  } catch {}
  if (res.status !== 200 || !said?.success) throw new Error(said?.errors?.[0]?.message ? `Cloudflare refused the token: ${said.errors[0].message}` : `Cloudflare answered ${res.status}. Try again in a minute.`);
  return (said.result ?? []).map((a: any) => ({ id: String(a.id), name: String(a.name) }));
}

export const methods = {
  /** Which Cloudflare account the token is for. */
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
    return { status: res.status, text: res.text, retryAfter: Number(res.headers['retry-after']) || 0 };
  },
};

function connect(el: HTMLElement, ctx: { accountId?: string; save(o: object): Promise<unknown> }): void {
  const list = (title: string, items: string[]) => {
    el.createEl('p', { text: title });
    const ul = el.createEl('ul');
    for (const text of items) ul.createEl('li', { text });
  };
  list('Make an API token in Cloudflare with these permissions, for the one account you use:', PERMISSIONS);
  list('For your own domain, also:', DOMAIN_PERMISSIONS);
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
      await ctx.save({ identity: one.id, label: `Cloudflare (${one.name})`, config: { accountId: one.id, accountName: one.name }, secrets: { TOKEN: value }, held: ['apps.manage'] });
    } catch (e) {
      token.setError((e as Error).message);
    } finally {
      save.setDisabled(false);
    }
  } });
}

export default class DeployAccounts extends Plugin {
  onload(): void {
    this.registerAccountType({ type: 'cloudflare', name: 'Cloudflare', description: 'A token for Deploy: who can open your apps, and their notes', icon: 'cloud', connect, methods });
  }
}
