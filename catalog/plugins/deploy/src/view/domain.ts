// An address of the user's own for an app with its own Worker: the form, Check, and how it is once it was added.
import { ui, type ListRowAction } from 'helenite';
import { CLOUDFLARE_ACCOUNT } from '../cloudflare-token';
import { hostOf, type Look, type Problem } from '../domains';
import type { Link, Online, OwnDomain } from '../providers/types';
import { bare } from './domain-dialogs';
import { googleAddress } from './sign-in-dialogs';
import type { Screen } from './view';

const LOOK = {
  active: { icon: 'circle-check', tone: 'success', label: 'Active', text: 'Active' },
  waiting: { icon: 'loader-circle', tone: 'accent', label: 'Waiting', text: 'Waiting for the certificate' },
  failed: { icon: 'circle-x', tone: 'danger', label: 'Failed', text: 'Failed' },
  adding: { icon: 'circle-x', tone: 'danger', label: 'Not added yet', text: 'Not added yet' },
} as const;
const AGAIN_MS = 15_000;

export class DomainScreen {
  /** What is in the box, kept when the page is drawn again. */
  private text = '';
  private of = '';
  /** What was typed before Check, by app, for Back. */
  private typed = new Map<string, string>();
  /** Why it could not be taken off, with a page that helps. */
  private trouble: Problem | null = null;
  /** Being added from Check. */
  private adding = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** The form is on screen, and is left alone when something else changes. */
  typing = false;

  stop(): void {
    clearTimeout(this.timer);
    this.of = '';
    this.adding = this.typing = false;
    this.trouble = null;
  }

  draw(body: HTMLElement, s: Screen, o: Online | undefined, host?: string): void {
    clearTimeout(this.timer);
    this.typing = false;
    if (!o || o.at === undefined || o.source.kind !== 'worker' || o.made.removing) return void ui.errorState(body, 'This app is not online any more.');
    if (this.adding) return void ui.loadingState(body, s.deploys.busy.get(o.id) ?? 'Adding…');
    // A stopped one can be checked again; any other is there, so Back finds how it is.
    if (o.domain && !(host === o.domain.host && o.domain.fix === 'check')) return this.drawState(body, s, o, o.domain);
    if (this.of !== `${o.id} ${host ?? ''}`) {
      this.of = `${o.id} ${host ?? ''}`;
      this.text = host ?? this.typed.get(o.id) ?? '';
    }
    if (!host) {
      const needs = s.load('needs', () => s.deploys.domains.needs(o));
      if (needs.state === 'loading') return void ui.loadingState(body, 'Checking…');
      return this.drawForm(body, s, o, undefined, needs.state === 'ready' ? needs.value : null);
    }
    const got = s.load('domain', () => s.deploys.domains.check(o, host));
    if (got.state === 'loading') return void ui.loadingState(body, 'Checking…');
    if (got.state === 'failed') return void ui.errorState(body, got.error, () => (s.forget(), s.redraw()));
    if ('problem' in got.value) return this.drawForm(body, s, o, host, got.value.problem);
    this.drawCheck(body, s, o, got.value.look);
  }

  private drawForm(body: HTMLElement, s: Screen, o: Online, host: string | undefined, problem: Problem | null): void {
    const box = body.createDiv({ cls: 'deploy-form' });
    if (problem?.needs) {
      const token = problem.needs === 'token';
      ui.callout(box, { tone: 'warning', text: problem.text, action: {
        text: !token ? 'Open Settings' : /another account/.test(problem.text) ? 'Change the token' : 'Add a token',
        onClick: () => (token ? void s.host.connect(CLOUDFLARE_ACCOUNT, 'Cloudflare').then((saved) => saved && s.here() && (s.forget(), s.redraw())) : s.host.openSettings()),
      } });
      return;
    }
    this.typing = true;
    const f = ui.field(box, { label: 'Address', hint: `In a domain of your Cloudflare account. ${bare(o.url)} keeps working.`, fill: true });
    const check = () => {
      let next: string;
      try {
        next = hostOf(this.text);
      } catch (e) {
        return f.setError((e as Error).message);
      }
      if (next !== host) return s.go({ screen: 'domain', id: o.id, host: next });
      s.forget();
      s.redraw();
    };
    const input = ui.textInput(f.control, { value: this.text, placeholder: 'tools.example.com', onInput: (v) => ((this.text = v), this.typed.set(o.id, v), f.setError(null)), onEnter: check });
    input.dataset.deployFocus = 'address';
    if (problem) ui.callout(box, { tone: 'danger', text: problem.text, ...open(s, problem.link) });
    button(s, box, [{ text: problem?.again ? 'Check again' : 'Check', primary: true, onClick: check }]);
  }

  private drawCheck(body: HTMLElement, s: Screen, o: Online, look: Look): void {
    const box = body.createDiv({ cls: 'deploy-form' });
    ui.keyValue(box, [
      { key: 'Address', value: look.host },
      { key: 'Domain', value: look.zone.name },
      { key: 'Goes to', value: `${o.source.name} (Worker ${o.id})` },
    ]);
    const again = { text: 'Check again', onClick: () => (s.forget(), s.redraw()) };
    if (look.inUse.length) {
      ui.callout(box, { tone: 'danger', text: `${look.host} is in use. Nothing was changed.`, ...open(s, look.link) });
      part(box, 'What is there', look.inUse.map((x) => x.text));
      part(box, 'Not in the way, and kept', look.kept);
      const can = look.inUse.every((x) => x.then);
      return button(s, box, [{ ...again, primary: !can }, ...(can ? [{ text: 'Replace…', onClick: () => void s.host.confirmReplace(o, look).then((yes) => yes && s.here() && this.add(s, o, look)) }] : [])]);
    }
    if (look.ours !== 'on') part(box, 'What is made', [`A DNS record for ${look.host}`, 'A certificate. Its name appears in public certificate logs']);
    part(box, 'Not in the way, and kept', look.kept);
    if (o.signedIn) ui.callout(box, { tone: 'warning', text: `The people from Sign-in can open it here too, once https://${look.host}${o.signedIn.callback} is added to the Google client.` });
    else ui.callout(box, { tone: 'warning', text: `${o.source.name}’s own code decides who can open it, here too. A sign-in you set up in Cloudflare Access for the workers.dev address does not cover this one.` });
    button(s, box, [{ text: 'Add', primary: true, onClick: () => this.add(s, o, look) }]);
  }

  private add(s: Screen, o: Online, look: Look): void {
    this.adding = true;
    s.deploys.domains.add(o, look.host, look.inUse.map((x) => x.key)).then(() => '', (e) => (e as Error).message).then((why) => {
      if (why) ui.notice(why, { kind: 'error' });
      if (!s.here()) return;
      this.adding = false;
      if (!why) return s.go({ screen: 'domain', id: o.id });
      s.forget();
      s.redraw();
    });
    s.redraw();
  }

  private drawState(body: HTMLElement, s: Screen, o: Online, d: OwnDomain): void {
    const { host, deploys } = s;
    const busy = deploys.busy.get(o.id);
    const box = body.createDiv({ cls: 'deploy-form' });
    // Asked once for each visit, then again while it waits.
    const tried = d.state === 'adding' || d.fix || busy ? null : s.load('domain-look', () => deploys.domains.look(o));
    const lookAgain = () => (s.forget('domain-look'), s.redraw());
    if (this.trouble && !busy) ui.callout(box, { tone: 'danger', text: this.trouble.text, ...open(s, this.trouble.link) });
    if (tried?.state === 'failed' && !busy) ui.callout(box, { tone: 'warning', text: `Could not look at it. ${tried.error}`, action: { text: 'Try again', onClick: lookAgain } });
    else if (d.why && !busy) {
      const text = d.state !== 'adding' ? d.why : `Not added yet${/^[a-z]/.test(d.why) ? ':' : '.'} ${d.why}`;
      if (d.fix === 'check') ui.callout(box, { tone: 'danger', text, action: { text: 'Check again', onClick: () => s.go({ screen: 'domain', id: o.id, host: d.host }) } });
      else if (d.fix) this.drawRetry(box, s, o, text);
      else ui.callout(box, { tone: 'danger', text, ...open(s, d.link) });
    } else if (d.state === 'adding' && !busy) this.drawRetry(box, s, o, 'Not added yet. Helenite was closed before it was done.');

    const look = LOOK[d.state];
    const { link } = d;
    const actions: ListRowAction[] = busy ? [] : [
      ...(d.state === 'active' ? [{ id: 'open', icon: 'arrow-up-right', label: 'Open', onClick: () => host.openUrl(`https://${d.host}`) }] : []),
      // The line above has room for one button, which is Try again.
      ...(d.fix && link ? [{ id: 'page', icon: 'external-link', label: link.label, onClick: () => host.openUrl(link.url) }] : []),
      ...(d.state === 'failed' && !d.fix ? [{ id: 'look', icon: 'refresh-cw', label: 'Look again', onClick: lookAgain }] : []),
      ...(d.state === 'adding' ? [] : [{ id: 'copy', icon: 'copy', label: 'Copy the address', onClick: () => host.copy(`https://${d.host}`) }]),
      { id: 'remove', icon: 'trash-2', label: 'Remove', onClick: () => void host.removeDomain(o).then((trouble) => {
        if (!s.here()) return;
        this.trouble = trouble;
        if (!o.domain) s.forget();
        s.redraw();
      }) },
    ];
    const sub = busy ?? (tried?.state === 'loading' && d.state === 'failed' ? 'Looking…' : look.text);
    const row = ui.listRow(box.createDiv(), {
      title: d.host, sub, tooltip: d.host, actions,
      ...(busy ? { icon: 'loader-circle', iconTone: 'accent', iconLabel: busy, spin: true } : { icon: look.icon, iconTone: look.tone, iconLabel: look.label, spin: d.state === 'waiting' }),
    });
    row.addClass('deploy-provider');
    for (const b of Array.from(row.querySelectorAll<HTMLElement>('[data-action]'))) b.dataset.deployFocus = `domain:${b.dataset.action}`;
    if (o.signedIn && d.state !== 'adding') googleAddress(box.createDiv(), s, 'Address for the Google client', `https://${d.host}${o.signedIn.callback}`);
    ui.keyValue(box, [{ key: 'Also at', value: bare(o.url) }]);
    if (d.state !== 'waiting' || busy) return;
    box.createDiv({ cls: 'deploy-fact', text: 'You can leave this page. Cloudflare goes on by itself.' });
    if (tried?.state !== 'loading') this.timer = setTimeout(() => s.here() && lookAgain(), AGAIN_MS);
  }

  private drawRetry(box: HTMLElement, s: Screen, o: Online, text: string): void {
    ui.callout(box, { tone: 'danger', text, action: { text: 'Try again', onClick: () => void s.deploys.domains.retry(o).catch((e) => ui.notice((e as Error).message, { kind: 'error' })).then(() => s.here() && (s.forget(), s.redraw())) } });
  }
}

const open = (s: Screen, link?: Link) => (link ? { action: { variant: 'icon' as const, icon: 'arrow-up-right', label: link.label, onClick: () => s.host.openUrl(link.url) } } : {});

function part(box: HTMLElement, title: string, items: string[]): void {
  if (!items.length) return;
  ui.sectionHeading(box, { title, level: 3 });
  const ul = box.createEl('ul', { cls: 'deploy-list' });
  for (const text of items) ul.createEl('li', { text });
}

function button(s: Screen, box: HTMLElement, all: { text: string; primary?: boolean; onClick: () => void }[]): void {
  const end = ui.toolbar(box);
  end.addClass('deploy-end');
  for (const { text, primary, onClick } of all) ui.button(end, { text, ...(primary ? { variant: 'primary' as const } : {}), onClick }).el.dataset.deployFocus = text;
}
