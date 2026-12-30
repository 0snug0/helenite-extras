// Move database: which app's, to where, and in which account or project. Nothing is made from here.
import { Setting } from 'obsidian';
import { ui } from 'helenite';
import type { DbHost } from '../db/host';
import { FRESH } from '../db/supabase';
import type { DbDraft } from '../nav';
import type { ToolState } from '../providers/types';
import { sizeText } from './check';
import { rowsText, total } from './databases';
import { drawFixHere } from './providers';
import type { Screen } from './view';

const FIREBASE = 'Firebase is not offered. Its Postgres costs from $9.37 a month after a 90-day trial, and its free database, Firestore, cannot run these apps’ queries.';
/** The provider whose sign-in a host uses, for what to do when it is not ready. */
const TOOL = { cloudflare: 'cloudflare', supabase: 'supabase' } as const;

export class MoveForm {
  /** What is picked. Kept while the view is open, so Back finds it. */
  draft: DbDraft = { app: '', to: 'cloudflare', place: '' };
  /** Held only here, and gone when it is used. */
  private code = '';

  draw(body: HTMLElement, s: Screen): void {
    const d = this.draft;
    const all = s.databases.apps();
    if (!all.length) return void ui.emptyState(body.createDiv({ cls: 'deploy-empty' }), 'No app in this project has a database.');
    const app = all.find((a) => a.id === d.app) ?? all[0]!;
    d.app = app.id;
    const form = body.createDiv({ cls: 'deploy-form' });
    const rows = form.createDiv();
    const pick = (label: string, hint: string, options: { value: string; text: string }[], value: string, set: (v: string) => void) => {
      const row = new Setting(rows).setName(label).setDesc(hint);
      const drop = ui.dropdown(row.controlEl, { label, options, value, onChange: (v) => (set(v), s.redraw()) });
      drop.el.dataset.deployFocus = `move:${label}`;
      return (m: string) => (row.setDesc(m), row.descEl.addClass('mod-warning'), drop.el.focus());
    };
    const names = all.map((a) => ({ value: a.id, text: a.name }));
    const other = (v: string) => Object.assign(d, { app: v, place: '' });

    if (app.own) {
      pick('What', 'An app with its own Cloudflare Worker', names, app.id, other);
      return void ui.callout(form, { tone: 'warning', text: `${app.name} has its own Worker, with a sync that also works offline. Moving its database here would take away changing it without the network, so it stays as it is.` });
    }
    const got = s.load(`where:${app.id}`, () => s.databases.look(app));
    const now = got.state === 'ready' ? got.value : null;
    const at = now?.where;
    const place = !at ? '' : at.at === 'here' ? 'On this Mac now' : `In ${s.databases.host(at.host).name} now`;
    pick('What', !now ? 'Looking where it is…' : now.info ? `${place}, ${sizeText(now.info.size)}, ${rowsText(total(now.info))}` : place, names, app.id, other);
    if (!now || !at) return;
    if (now.error) return void ui.callout(form, { tone: 'danger', text: now.error, action: { text: 'Try again', onClick: () => (s.forget(), s.redraw()) } });
    if (s.databases.moving(app.id)) return void ui.callout(form, { tone: 'info', text: `${app.name} is being moved.`, action: { variant: 'icon', icon: 'arrow-up-right', label: 'Show the move', onClick: () => s.go({ screen: 'moving', app: app.id }) } });

    const guest = at.at === 'hosted' && !at.owner;
    const targets = [
      ...(at.at === 'hosted' && !guest ? [{ value: 'here', text: 'This Mac' }] : []),
      ...(guest ? [] : s.databases.hosts.filter((h) => at.at === 'here' || h.id !== at.host).map((h) => ({ value: h.id as string, text: h.name }))),
      { value: 'shared', text: 'A shared database' },
    ];
    if (!targets.some((t) => t.value === d.to)) Object.assign(d, { to: targets[0]!.value, place: '' });
    const to = (hint: string) => pick('To', hint, targets, d.to, (v) => Object.assign(d, { to: v, place: '' }));
    if (d.to === 'shared') {
      to('One that someone let you in to');
      return this.shared(form, s, app.id, app.name, at.at === 'here');
    }
    if (d.to === 'here') {
      to('It then works without the network, on this Mac only');
      return void this.end(form, 'Check', () => s.go({ screen: 'move-check', move: { ...d, place: '' } }));
    }
    this.host(form, s, s.databases.host(d.to), app.name, to, pick);
  }

  private host(form: HTMLElement, s: Screen, host: DbHost, app: string, to: (hint: string) => unknown, pick: (label: string, hint: string, options: { value: string; text: string }[], value: string, set: (v: string) => void) => (m: string) => void): void {
    const d = this.draft;
    const tool = s.load<ToolState>(`db-state:${host.id}`, () => host.state());
    const state: ToolState | null = tool.state === 'ready' ? tool.value : tool.state === 'failed' ? { state: 'failed', message: tool.error } : null;
    to(state?.state === 'ready' ? `Signed in as ${state.account}` : state ? 'Not ready on this computer' : 'Checking your sign-in…');
    const facts = () => {
      const warning = host.warning?.(app);
      if (warning) ui.callout(form, { tone: 'warning', text: warning });
      for (const text of [host.free, FIREBASE]) form.createDiv({ cls: 'deploy-fact', text });
    };
    if (state?.state !== 'ready') {
      if (!state) return;
      this.fix(form, s, host, state);
      facts();
      return void this.end(form, 'Check again', () => (s.forget(), s.redraw()));
    }
    const places = s.load(`db-places:${host.id}`, () => host.places());
    if (places.state === 'loading') return void ui.loadingState(form, `Reading your ${host.place.label.toLowerCase()}s…`);
    if (places.state === 'failed') return void ui.callout(form, { tone: 'danger', text: places.error, action: { text: 'Try again', onClick: () => (s.forget(), s.redraw()) } });
    const list = places.value;
    const { fresh } = host.place;
    const options = [...list.map((p) => ({ value: p.id, text: list.filter((x) => x.name === p.name).length > 1 ? `${p.name} (${p.id})` : p.name })), ...(fresh ? [{ value: FRESH, text: fresh }] : [])];
    if (!options.some((o) => o.value === d.place)) d.place = '';
    // With one to pick from there is nothing to choose. With more, nothing is taken for the user.
    if (!d.place && options.length === 1) d.place = options[0]!.value;
    const what = host.place.label.toLowerCase();
    const wrong = pick(host.place.label, host.place.hint, [...(d.place ? [] : [{ value: '', text: `Pick ${what === 'account' ? 'an' : 'a'} ${what}` }]), ...options], d.place, (v) => (d.place = v));
    facts();
    this.end(form, 'Check', () => (d.place ? s.go({ screen: 'move-check', move: { ...d } }) : wrong(`Pick ${what === 'account' ? 'an' : 'a'} ${what}.`)));
  }

  /** How to get the host's tool ready, as the Providers tab says it. */
  private fix(form: HTMLElement, s: Screen, host: DbHost, state: ToolState): void {
    const box = form.createDiv({ cls: 'deploy-fix' });
    const provider = s.deploys.providers.find((p) => p.id.startsWith(TOOL[host.id]));
    if (provider) drawFixHere(box, s, provider.id, state);
    else if ('message' in state && state.message) ui.callout(box, { tone: 'warning', text: state.message });
  }

  private shared(form: HTMLElement, s: Screen, app: string, name: string, here: boolean): void {
    const f = ui.field(form, { label: `Code for ${name}`, hint: 'Paste the code you were given. It is kept in your keychain.', fill: true });
    const input = ui.textInput(f.control, { value: this.code, placeholder: 'helenite-db:…', onInput: (v) => ((this.code = v), f.setError(null)) });
    form.createDiv({ cls: 'deploy-fact', text: `${name} then shows the shared data, not what it has now.${here ? ' The database on this Mac is kept as a backup until you remove it.' : ''}` });
    const b = this.end(form, 'Use it', async () => {
      b.setBusy(true);
      try {
        await s.databases.join(app, this.code);
        this.code = '';
        ui.notice(`${name} uses the shared database now.`);
        s.go({ screen: 'databases' });
      } catch (e) {
        b.setBusy(false);
        f.setError((e as Error).message);
        input.focus();
      }
    });
  }

  private end(form: HTMLElement, text: string, onClick: () => unknown) {
    const bar = ui.toolbar(form);
    bar.addClass('deploy-end');
    return ui.button(bar, { text, variant: 'primary', onClick });
  }
}
