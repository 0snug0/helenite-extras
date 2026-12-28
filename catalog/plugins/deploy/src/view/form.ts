// Put online: what, where, in which project and who can open it. Nothing is sent from here.
import { randomBytes } from 'node:crypto';
import { Setting } from 'obsidian';
import { ui } from 'helenite';
import { parseEmails, type Draft } from '../nav';
import type { Source } from '../pack';
import type { ExtraField, Provider } from '../providers/types';
import { drawFixHere, providerState } from './providers';
import type { Screen } from './view';

const NEW = ' new';

export class FormScreen {
  /** What is picked. Kept while the view is open, so Back finds it. */
  draft: Draft = { folder: '', provider: '', project: '', newProject: false, extra: {}, others: [] };
  private named = false;
  private typed: string | null = null;

  draw(body: HTMLElement, s: Screen): void {
    const d = this.draft;
    const all = s.deploys.sources();
    if (!all.length) return void ui.emptyState(body, 'This project has no app or site to put online.');
    const source = all.find((x) => x.folder === d.folder) ?? all[0]!;
    d.folder = source.folder;
    const fits = s.deploys.providers.filter((p) => p.kinds.includes(source.kind));
    const provider = fits.find((p) => p.id === d.provider) ?? fits[0]!;
    d.provider = provider.id;
    const form = body.createDiv({ cls: 'deploy-form' });

    const pick = (label: string, hint: string, options: { value: string; text: string }[], value: string, set: (v: string) => void) => {
      const row = new Setting(form).setName(label).setDesc(hint);
      ui.dropdown(row.controlEl, { label, options, value, onChange: (v) => (set(v), s.redraw()) }).el.dataset.deployFocus = label;
    };
    pick('What', 'An app or a site of this project', all.map((x) => ({ value: x.folder, text: x.name })), source.folder, (v) => {
      // People named for one app are not named for the next.
      Object.assign(d, { folder: v, others: [] });
      this.named = false;
      this.typed = null;
    });

    const state = providerState(s, provider.id);
    const ready = state.state === 'ready' && state.value.state === 'ready' ? state.value : null;
    const who = state.state === 'ready' && 'account' in state.value ? state.value.account : null;
    const refused = state.state === 'ready' && state.value.state === 'refused';
    const hint = who ? `Signed in as ${who}` : ready || refused ? provider.name : state.state === 'loading' ? 'Checking your sign-in…' : 'Not ready on this computer';
    pick('Where', hint, fits.map((p) => ({ value: p.id, text: p.name })), provider.id, (v) => Object.assign(d, { provider: v, project: '', newProject: false, extra: {} }));
    if (!ready) {
      if (state.state === 'ready') drawFixHere(form.createDiv({ cls: 'deploy-fix' }), s, provider.id, state.value);
      if (state.state !== 'loading' && !refused) this.end(form, 'Check again', () => (s.forget(), s.redraw()));
      return;
    }

    const projects = s.load(`projects:${provider.id}:${ready.account}`, () => provider.projects(ready.account));
    if (projects.state === 'failed') {
      ui.callout(form, { tone: 'danger', text: projects.error, action: { text: 'Try again', onClick: () => (s.forget(), s.redraw()) } });
      return;
    }
    if (projects.state === 'loading') return void ui.loadingState(form, 'Reading your projects…');
    const list = projects.value;
    const { newProject } = provider;
    if (!d.newProject && !list.some((p) => p.id === d.project)) Object.assign(d, list[0] ? { project: list[0].id } : { project: '', newProject: !!newProject });
    if (d.newProject && !d.project) d.project = `helenite-${randomBytes(3).toString('hex')}`;
    const { label: projectLabel, hint: projectHint } = provider.form.project;
    if (newProject || list.length > 1) pick(projectLabel, projectHint, [...list.map((p) => ({ value: p.id, text: p.name === p.id ? p.id : `${p.name} (${p.id})` })), ...(newProject ? [{ value: NEW, text: 'Create a new project' }] : [])], d.newProject ? NEW : d.project,
      (v) => Object.assign(d, v === NEW ? { project: '', newProject: true } : { project: v, newProject: false }));
    let idError: ((m: string | null) => void) | null = null;
    if (d.newProject) {
      const f = ui.field(form, { label: 'Name of the new project', hint: 'Lower-case letters, digits and hyphens. No one else may have it.', fill: true });
      ui.textInput(f.control, { value: d.project, onInput: (v) => ((d.project = v.trim()), f.setError(null)) });
      idError = (m) => f.setError(m);
    }

    const fields = provider.form.fields.map((x) => this.extra(form, s, provider, x));

    const peopleError = this.people(form, s, source, provider, ready.account);
    this.end(form, 'Check', () => {
      const wrong = d.newProject ? newProject?.check(d.project) : null;
      if (wrong) return idError?.(wrong);
      if (d.newProject && list.some((p) => p.id === d.project)) return idError?.('You have a project with this name. Pick it above.');
      for (const { x, wrong } of fields) {
        const no = x.check(d.extra[x.id] ?? '');
        if (no) return wrong(no);
      }
      let others: string[] = [];
      if (source.kind === 'app' && this.named) {
        try {
          others = parseEmails(this.typed ?? d.others.join(', ')).filter((e) => e !== ready.account.toLowerCase());
          if (!others.length) throw new Error('Name at least one other person.');
        } catch (e) {
          return peopleError((e as Error).message);
        }
      }
      d.others = others;
      s.go({ screen: 'check', draft: { ...d } });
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
    const isApp = source.kind === 'app';
    if (this.draft.others.length && this.typed === null) this.named = true;
    const row = new Setting(form).setName('Who can open it').setDesc(isApp ? provider.form.signIn : 'A site has no notes, and no sign-in');
    const options = isApp ? [{ value: 'me', text: 'Only me' }, { value: 'named', text: 'People I name' }] : [{ value: 'anyone', text: 'Anyone' }];
    const drop = ui.dropdown(row.controlEl, { label: 'Who can open it', options, value: isApp ? (this.named ? 'named' : 'me') : 'anyone', onChange: (v) => ((this.named = v === 'named'), s.redraw()) });
    drop.el.dataset.deployFocus = 'who';
    if (!isApp || !this.named) return () => {};
    const e = ui.field(form, { label: provider.form.emails, hint: `Separated by commas. ${account} can always open it.`, fill: true });
    ui.textInput(e.control, { value: this.typed ?? this.draft.others.join(', '), placeholder: 'ana@example.com, sam@example.com', onInput: (v) => ((this.typed = v), e.setError(null)) });
    return (m) => e.setError(m);
  }

  private end(form: HTMLElement, text: string, onClick: () => void): void {
    const bar = ui.toolbar(form);
    bar.addClass('deploy-end');
    ui.button(bar, { text, variant: 'primary', onClick });
  }
}
