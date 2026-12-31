// What Sign-in asks: a person to add or remove, the Google client, and who can open one app.
import { Setting, type App } from 'obsidian';
import { ui } from 'helenite';
import type { Deploys } from '../deploys';
import { parseEmails } from '../nav';
import type { Online, Who } from '../providers/types';
import { at } from '../providers/worker-door';
import { CLOSED, EVERYONE, GOOGLE, NAMED, NOBODY, NO_ONE } from './sign-in-words';
import type { Screen, ViewHost } from './view';

const CONSOLE = 'https://console.cloud.google.com/auth/clients';

export interface GoogleAddress {
  name: string;
  url: string;
}

/** Where Google sends people back to, at each address of an app. Empty before it is online or when Google is not asked. */
export function googleAddresses(d: Deploys, o: Online): GoogleAddress[] {
  const callback = d.signInPaths(o.source)?.callback ?? o.signedIn?.callback;
  if (!callback || !o.url) return [];
  const own = o.domain && o.domain.state !== 'adding' ? o.domain.host : null;
  return [{ name: o.source.name, url: at(o, callback) }, ...(own ? [{ name: `${o.source.name}, ${own}`, url: `https://${own}${callback}` }] : [])];
}

export function googleAddress(parent: HTMLElement, s: { host: Pick<ViewHost, 'copy'> }, name: string, url: string): void {
  const row = new Setting(parent).setName(name).setDesc(url);
  row.settingEl.addClass('deploy-address');
  ui.button(row.controlEl, { variant: 'icon', icon: 'copy', label: 'Copy', onClick: () => s.host.copy(url) });
}

export async function askPerson(app: App, d: Deploys): Promise<boolean> {
  let text = '';
  const saved = await ui.dialog<true>(app, {
    title: 'Add a person',
    render: (body, ctx) => {
      const f = ui.field(body, { label: 'Email', hint: `The one they sign in with. They can open every app that says “${EVERYONE}”.`, fill: true });
      ui.textInput(f.control, { placeholder: 'ana@example.com', onInput: (v) => ((text = v), ctx.setError(null)), onEnter: () => ctx.button('add')?.el.click() });
    },
    actions: [{ id: 'add', text: 'Add', variant: 'primary', onClick: async (ctx) => {
      await d.signIn.add(parseEmails(text));
      ctx.close(true);
    } }],
  });
  return saved === true;
}

export async function askDrop(app: App, d: Deploys, person: string): Promise<boolean> {
  const { signIn } = d;
  const out = d.state.all().filter((o) => signIn.who(o) === 'list' && (o.source.kind === 'worker' ? o.signedIn : o.people && o.account.toLowerCase() !== person)).map((o) => o.source.name);
  const kept = d.state.all().filter((o) => o.source.kind !== 'worker' && signIn.who(o) === 'list' && o.account.toLowerCase() === person).map((o) => o.source.name);
  const names = (all: string[]) => new Intl.ListFormat('en').format(all);
  return await ui.dialog<true>(app, {
    title: `Remove ${person}?`,
    focus: 'cancel',
    render: (body) => {
      if (out.length) body.createEl('p', { text: `They are shut out of ${names(out)} at once.` });
      if (kept.length) body.createEl('p', { text: `They can still open ${names(kept)}, which went online with their account.` });
      body.createEl('p', { text: 'Apps in other projects follow when you open that project and press Apply.' });
    },
    actions: [{ id: 'remove', text: 'Remove', variant: 'danger', onClick: async (ctx) => {
      await signIn.drop(person);
      ctx.close(true);
    } }],
  }) === true;
}

export async function askClient(app: App, d: Deploys, host: ViewHost): Promise<boolean> {
  const { signIn } = d;
  await signIn.read();
  const has = await signIn.hasSecret();
  let id = signIn.now.google?.id ?? '';
  let secret = '';
  const all = d.state.all().flatMap((o) => googleAddresses(d, o));
  const saved = await ui.dialog<true>(app, {
    title: 'Google client',
    cancel: false,
    render: (body, ctx) => {
      const p = body.createEl('p', { text: 'From Google’s console, a client of the type Web application. ' });
      if (all.length) {
        p.appendText(all.length === 1 ? 'Add this address to it ' : 'Add these addresses to it ');
        p.createEl('b', { text: 'before' });
        p.appendText(' you save:');
      } else p.appendText('Once an app is online, its row in Sign-in has the address to add to it.');
      for (const x of all) googleAddress(body, { host }, x.name, x.url);
      const save = () => ctx.button('save')?.el.click();
      const a = ui.field(body, { label: 'Client ID', fill: true });
      ui.textInput(a.control, { value: id, placeholder: '…apps.googleusercontent.com', onInput: (v) => ((id = v.trim()), ctx.setError(null)), onEnter: save });
      const kept = signIn.lasting ? 'Kept in your keychain.' : 'Kept until Helenite closes, as this computer has no Mac keychain.';
      const b = ui.field(body, { label: 'Client secret', hint: `${kept} ${has ? 'Leave it empty to keep the one there is.' : 'Google shows it only once; you can add a second one to the same client.'}`, fill: true });
      ui.textInput(b.control, { secret: true, onInput: (v) => ((secret = v.trim()), ctx.setError(null)), onEnter: save });
    },
    actions: [
      { id: 'console', text: 'Open Google’s console', onClick: () => host.openUrl(CONSOLE) },
      { id: 'save', text: 'Save', variant: 'primary', onClick: async (ctx) => {
        await signIn.setClient(id, secret);
        ctx.close(true);
      } },
    ],
  });
  return saved === true;
}

export async function askWho(app: App, d: Deploys, o: Online): Promise<void> {
  const { signIn } = d;
  await signIn.read();
  const isWorker = o.source.kind === 'worker';
  const me = o.account.toLowerCase();
  let who: Who = signIn.who(o);
  let text = who === 'own' ? (o.people ?? []).filter((p) => isWorker || p !== me).join(', ') : '';
  const list = signIn.now.people;
  const hints: Record<Who, string> = {
    list: list.length ? signIn.peopleOf(o, 'list').join(', ') : NOBODY,
    own: 'Only for this app.',
    none: CLOSED,
  };
  if (isWorker && list.length) hints.list = list.join(', ');
  await ui.dialog<true>(app, {
    title: `Who can open ${o.source.name}`,
    render: (body, ctx) => {
      body.createEl('p', { text: `${isWorker ? GOOGLE : d.provider(o.provider).form.signIn}.` });
      const f = ui.field(body, { label: 'Who', hint: hints[who], fill: true });
      const emails = body.createDiv();
      const show = () => {
        f.setHint(hints[who]);
        emails.hidden = who !== 'own';
        ctx.setError(null);
      };
      ui.dropdown<Who>(f.control, { options: [{ value: 'list', text: EVERYONE }, { value: 'own', text: NAMED }, ...(isWorker ? [{ value: 'none' as const, text: NO_ONE }] : [])], value: who, onChange: (v) => ((who = v), show()) });
      const e = ui.field(emails, { label: 'Their emails', hint: isWorker ? 'Separated by commas.' : `Separated by commas. ${o.account} can always open it. Leave this empty for only you.`, fill: true });
      ui.textInput(e.control, { value: text, placeholder: 'ana@example.com, sam@example.com', onInput: (v) => ((text = v), ctx.setError(null)), onEnter: () => ctx.button('save')?.el.click() });
      show();
    },
    actions: [{ id: 'save', text: 'Save', variant: 'primary', onClick: async (ctx) => {
      const named = who === 'own' ? parseEmails(text) : [];
      if (who === 'list' && !list.length && !isWorker) throw new Error('No one is on the list yet. Add someone in Sign-in first.');
      await signIn.choose(o, who, isWorker || who !== 'own' ? named : [me, ...named.filter((p) => p !== me)]);
      ctx.close(true);
    } }],
  });
}
