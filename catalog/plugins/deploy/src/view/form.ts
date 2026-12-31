// Put online: what, where, in which project and who can open it. Nothing is sent from here.
import { randomBytes } from 'node:crypto';
import { Setting } from 'obsidian';
import { ui } from 'helenite';
import { parseEmails, type Draft } from '../nav';
import type { Source } from '../pack';
import type { ExtraField, Provider } from '../providers/types';
import { ownSignIn } from './own-sign-in';
import { CLOSED, EVERYONE, GOOGLE, NAMED, NOBODY, NO_ONE } from './sign-in-words';
import { drawFixHere, providerState } from './providers';
import type { Loaded, Screen } from './view';

const NEW = ' new';
/** Who can open it is a list of people. */
const listed = (source: Source) => source.kind === 'app' || source.kind === 'server';

export class FormScreen {
  /** What is picked. Kept while the view is open, so Back finds it. */
  draft: Draft = { folder: '', provider: '', project: '', newProject: false, extra: {}, others: [] };
  private named = false;
  /** Who can open it was picked, not suggested. */
  private picked = false;
  private typed: string | null = null;
  /** The account was filled in as the only one, not picked. */
  private only = false;

  /** Picks what to put online. The rest stays as it was filled in, but people named for one app are not named for the next. */
  choose(folder: string): void {
    if (folder === this.draft.folder) return;
    Object.assign(this.draft, { folder, others: [], anyone: false, who: undefined });
    this.named = this.picked = false;
    this.typed = null;
  }

  draw(body: HTMLElement, s: Screen): void {
    const d = this.draft;
    const all = s.deploys.sources();
    if (!all.length) return void ui.emptyState(body, 'This project has no app or site to put online.');
    const source = all.find((x) => x.folder === d.folder) ?? all[0]!;
    d.folder = source.folder;
    const fits = s.deploys.providers.filter((p) => p.kinds.includes(source.kind)).map((p) => s.deploys.provider(p.id, source.kind));
    const provider = fits.find((p) => p.id === d.provider) ?? fits[0]!;
    d.provider = provider.id;
    const form = body.createDiv({ cls: 'deploy-form' });

    const pick = (label: string, hint: string, options: { value: string; text: string }[], value: string, set: (v: string) => void) => {
      const row = new Setting(form).setName(label).setDesc(hint);
      const drop = ui.dropdown(row.controlEl, { label, options, value, onChange: (v) => (set(v), s.redraw()) });
      drop.el.dataset.deployFocus = label;
      return (m: string) => (row.setDesc(m), row.descEl.addClass('mod-warning'), drop.el.focus());
    };
    pick('What', source.kind === 'worker' ? 'An app with its own Cloudflare Worker (wrangler.jsonc)' : source.kind === 'server' ? 'A folder with its own server (Dockerfile)' : 'An app or a site of this project', all.map((x) => ({ value: x.folder, text: x.name })), source.folder, (v) => this.choose(v));

    const state = providerState(s, provider.id, source.kind);
    const ready = state.state === 'ready' && state.value.state === 'ready' ? state.value : null;
    const who = state.state === 'ready' && 'account' in state.value ? state.value.account : null;
    const refused = state.state === 'ready' && state.value.state === 'refused';
    const hint = who ? `Signed in as ${who}` : ready || refused ? provider.name : state.state === 'loading' ? 'Checking your sign-in…' : 'Not ready on this computer';
    pick('Where', hint, fits.map((p) => ({ value: p.id, text: p.name })), provider.id, (v) => Object.assign(d, { provider: v, project: '', account: undefined, newProject: false, extra: {} }));
    if (!ready) {
      if (state.state === 'ready') drawFixHere(form.createDiv({ cls: 'deploy-fix' }), s, provider.id, state.value);
      if (state.state !== 'loading' && !refused) this.end(form, 'Check again', () => (s.forget(), s.redraw()));
      return;
    }

    const asks = provider.form.account;
    let account = ready.account;
    let noAccount = (_m: string) => {};
    if (asks) {
      const got = s.load(`accounts:${provider.id}`, () => asks.options());
      const all = got.state === 'ready' ? got.value : [];
      if (got.state === 'ready' && !all.some((a) => a.id === d.account)) delete d.account;
      account = d.account ?? '';
      const row = new Setting(form).setName(asks.label).setDesc(got.state === 'failed' ? got.error : asks.hint);
      const drop = ui.dropdown(row.controlEl, { label: asks.label, options: [{ value: '', text: got.state === 'loading' ? 'Reading…' : 'Pick an account' }, ...all.map((a) => ({ value: a.id, text: a.name }))], value: account, onChange: (v) => (Object.assign(d, { account: v || undefined, project: '' }), s.redraw()) });
      drop.el.dataset.deployFocus = 'account';
      noAccount = (m) => (row.setDesc(m), row.descEl.addClass('mod-warning'), drop.el.focus());
    }

    const projects: Loaded<{ id: string; name: string }[]> = asks && !account ? { state: 'ready', value: [] } : s.load(`projects:${provider.id}:${source.kind === 'worker'}:${account}`, () => provider.projects(account));
    if (projects.state === 'failed') {
      ui.callout(form, { tone: 'danger', text: projects.error, action: { text: 'Try again', onClick: () => (s.forget(), s.redraw()) } });
      return;
    }
    if (projects.state === 'loading') return void ui.loadingState(form, 'Reading your projects…');
    const list = projects.value;
    const { newProject } = provider;
    const { label: projectLabel, hint: projectHint, pick: picks } = provider.form.project;
    // Where the account is picked, so is the project: nothing is taken for the user.
    if (asks || (picks && list.length !== 1)) {
      if (this.only || !list.some((p) => p.id === d.project)) d.project = '';
      this.only = false;
    } else if (!d.newProject && !list.some((p) => p.id === d.project)) Object.assign(d, list[0] ? { project: list[0].id } : { project: '', newProject: !!newProject });
    if (picks && list.length === 1) this.only = true;
    if (d.newProject && !d.project) d.project = `helenite-${randomBytes(3).toString('hex')}`;
    let noProject = (_m: string) => {};
    if (newProject || asks || picks || list.length > 1) noProject = pick(projectLabel, projectHint, [...(asks ? [{ value: '', text: account ? 'Pick a project' : 'Pick an account first' }] : picks && list.length !== 1 ? [{ value: '', text: 'Pick an account' }] : []), ...list.map((p) => ({ value: p.id, text: p.name === p.id ? p.id : picks && list.filter((x) => x.name === p.name).length === 1 ? p.name : `${p.name} (${p.id})` })), ...(newProject ? [{ value: NEW, text: 'Create a new project' }] : [])], d.newProject ? NEW : d.project,
      (v) => Object.assign(d, v === NEW ? { project: '', newProject: true } : { project: v, newProject: false }));
    let idError: ((m: string | null) => void) | null = null;
    if (d.newProject) {
      const f = ui.field(form, { label: 'Name of the new project', hint: 'Lower-case letters, digits and hyphens. No one else may have it.', fill: true });
      ui.textInput(f.control, { value: d.project, onInput: (v) => ((d.project = v.trim()), f.setError(null)) });
      idError = (m) => f.setError(m);
    }

    const fields = provider.form.fields.map((x) => this.extra(form, s, provider, x));

    const peopleError = this.people(form, s, source, provider, account);
    if (source.kind === 'worker' && !s.deploys.signInPaths(source)) ownSignIn(form, source);
    if (provider.form.warning) ui.callout(form, { tone: 'warning', text: provider.form.warning });
    this.end(form, 'Check', () => {
      if (asks && !account) return noAccount('Pick an account.');
      if (asks && !d.project) return noProject('Pick a project.');
      if (picks && !d.project) return noProject('Pick an account.');
      const wrong = d.newProject ? newProject?.check(d.project) : null;
      if (wrong) return idError?.(wrong);
      if (d.newProject && list.some((p) => p.id === d.project)) return idError?.('You have a project with this name. Pick it above.');
      for (const { x, wrong } of fields) {
        const no = x.check(d.extra[x.id] ?? '');
        if (no) return wrong(no);
      }
      let others: string[] = [];
      if ((listed(source) || source.kind === 'worker') && this.named && !d.anyone) {
        try {
          others = parseEmails(this.typed ?? d.others.join(', ')).filter((e) => source.kind === 'worker' || e !== account.toLowerCase());
          if (!others.length) throw new Error(source.kind === 'worker' ? 'Name at least one person.' : 'Name at least one other person.');
        } catch (e) {
          return peopleError((e as Error).message);
        }
      }
      d.others = others;
      s.go({ screen: 'check', draft: { ...d, ...(source.kind === 'worker' ? { extra: {} } : {}) } });
    });
  }

  /** A row only this provider asks: text, or a list to pick from. `wrong` says so at the row and goes there. */
  private extra(form: HTMLElement, s: Screen, provider: Provider, x: ExtraField) {
    const d = this.draft;
    const set = (v: string) => (d.extra = { ...d.extra, [x.id]: v });
    if (!x.options) {
      const row = ui.field(form, { label: x.label, hint: x.hint, fill: true });
      const input = ui.textInput(row.control, { value: d.extra[x.id] ?? '', placeholder: x.placeholder, onInput: (v) => (set(v.trim()), row.setError(null)) });
      return { x, wrong: (m: string) => (row.setError(m), input.focus()) };
    }
    const got = s.load(`options:${provider.id}:${x.id}`, () => x.options!());
    const all = got.state === 'ready' ? got.value : [];
    if (got.state === 'ready' && !all.some((o) => o.id === d.extra[x.id])) delete d.extra[x.id];
    const row = new Setting(form).setName(x.label).setDesc(got.state === 'failed' ? got.error : x.hint);
    const drop = ui.dropdown(row.controlEl, { label: x.label, options: [{ value: '', text: got.state === 'loading' ? 'Reading…' : x.placeholder }, ...all.map((o) => ({ value: o.id, text: o.name }))], value: d.extra[x.id] ?? '', onChange: (v) => (set(v), s.redraw()) });
    drop.el.dataset.deployFocus = x.id;
    return { x, wrong: (m: string) => (row.setDesc(m), row.descEl.addClass('mod-warning'), drop.el.focus()) };
  }

  private people(form: HTMLElement, s: Screen, source: Source, provider: Provider, account: string): (m: string) => void {
    const d = this.draft;
    const takesPart = !!s.deploys.signInPaths(source);
    const { people } = s.deploys.signIn.now;
    if (d.others.length && this.typed === null) this.named = this.picked = true;
    else if (d.who || d.anyone) this.picked = true;
    // A new one starts with everyone in Sign-in, once there is someone.
    if (!this.picked) d.who = takesPart || (listed(source) && people.length) ? 'list' : undefined;
    const hint = d.who === 'none' ? CLOSED : takesPart ? GOOGLE : source.kind === 'app' ? provider.form.signIn : source.kind === 'worker' ? provider.form.signIn : source.kind === 'server' ? 'It gets no notes' : 'A site has no notes, and no sign-in';
    const row = new Setting(form).setName('Who can open it').setDesc(d.who === 'list' ? `${hint}. ${people.join(', ') || NOBODY}` : hint);
    const anyone = { value: 'anyone', text: 'Anyone' };
    const list = { value: 'list', text: EVERYONE };
    const options = takesPart ? [list, { value: 'named', text: NAMED }, { value: 'none', text: NO_ONE }] : source.kind === 'worker' ? [{ value: 'own', text: 'Its own sign-in' }] : listed(source) ? [list, { value: 'me', text: 'Only me' }, { value: 'named', text: NAMED }, ...(source.kind === 'server' ? [anyone] : [])] : [anyone];
    const value = source.kind === 'worker' && !takesPart ? 'own' : d.who ? d.who : !listed(source) || d.anyone ? 'anyone' : this.named ? 'named' : 'me';
    const drop = ui.dropdown(row.controlEl, { label: 'Who can open it', options, value, onChange: (v) => ((this.picked = true), (this.named = v === 'named'), (d.anyone = v === 'anyone'), (d.who = v === 'list' || v === 'none' ? v : undefined), s.redraw()) });
    drop.el.dataset.deployFocus = 'who';
    if (value !== 'named') return () => {};
    const e = ui.field(form, { label: provider.form.emails || 'Their emails', hint: source.kind === 'worker' ? 'Separated by commas. Only for this app.' : `Separated by commas. ${account || 'Your account'} can always open it.`, fill: true });
    ui.textInput(e.control, { value: this.typed ?? this.draft.others.join(', '), placeholder: 'ana@example.com, sam@example.com', onInput: (v) => ((this.typed = v), e.setError(null)) });
    return (m) => e.setError(m);
  }

  private end(form: HTMLElement, text: string, onClick: () => void): void {
    const bar = ui.toolbar(form);
    bar.addClass('deploy-end');
    ui.button(bar, { text, variant: 'primary', onClick });
  }
}
