// What is about to happen, before anything is sent.
import { ui } from 'helenite';
import type { Checked, Request } from '../deploys';
import type { Draft } from '../nav';
import { ownSignIn } from './own-sign-in';
import { providerState } from './providers';
import type { Screen } from './view';

export const sizeText = (n: number): string => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function drawCheck(body: HTMLElement, s: Screen, d: Draft, sent: () => void): void {
  const source = s.deploys.sources().find((x) => x.folder === d.folder);
  if (!source) return void ui.errorState(body, `${d.folder} is not in this project any more.`);
  const provider = s.deploys.provider(d.provider, source.kind);
  const tool = providerState(s, d.provider, source.kind);
  if (tool.state === 'loading') return void ui.loadingState(body, 'Checking…');
  if (tool.state === 'failed' || tool.value.state !== 'ready') {
    return void ui.errorState(body, tool.state === 'failed' ? tool.error : tool.value.state === 'ready' ? '' : tool.value.message, () => (s.forget(), s.redraw()));
  }
  // Where the form asks for the account, that one is used.
  const account = d.account ?? tool.value.account;
  const isApp = source.kind === 'app';
  const isWorker = source.kind === 'worker';
  const takesPart = !!s.deploys.signInPaths(source);
  const open = source.kind === 'site' || (isWorker && (!takesPart || !!d.who)) || !!d.anyone;
  const request: Request = { source, provider: d.provider, account, project: d.project, newProject: d.newProject, extra: d.extra, people: open ? null : isWorker ? d.others : [account.toLowerCase(), ...d.others], ...(d.who && !d.anyone ? { who: d.who } : isWorker && takesPart ? { who: 'own' as const } : {}) };
  const { people: listed } = s.deploys.signIn.now;
  const got = s.load('check', () => s.deploys.check(request));
  if (got.state === 'loading') return void ui.loadingState(body, 'Checking…');
  if (got.state === 'failed') return void ui.errorState(body, got.error, () => (s.forget(), s.redraw()));
  const c = got.value;

  const box = body.createDiv({ cls: 'deploy-form' });
  ui.keyValue(box, [
    { key: 'What', value: source.name },
    { key: 'Where', value: provider.newProject || provider.form.account ? `${provider.name}, project ${c.project ?? d.project}` : provider.form.project.pick ? `${provider.name}, ${c.project ?? d.project}` : provider.name },
    ...provider.form.fields.map((f) => ({ key: f.label, value: d.extra[f.id] || f.empty })),
    ...(account ? [{ key: 'Signed in as', value: account }] : []),
    { key: 'Who can open it', value: request.who === 'none' ? 'No one' : request.who === 'list' ? `Everyone in Sign-in${listed.length ? `: ${[...new Set([...(request.people ?? []), ...listed])].join(', ')}` : ''}` : request.people ? request.people.join(', ') : isWorker ? 'Its own sign-in' : 'Anyone' },
  ]);
  for (const f of c.first ?? []) ui.callout(box, { tone: 'danger', text: f.text, action: { variant: 'icon', icon: 'arrow-up-right', label: 'Open the page', onClick: () => s.host.openUrl(f.url) } });
  if (c.takesOver) ui.callout(box, { tone: 'warning', text: `A Worker called ${c.takesOver} is online in this account. Deploy replaces its code and settings. Its address, data and secrets stay.` });
  if (isWorker && !takesPart) ownSignIn(box, source);
  if (c.lacks) ui.callout(box, { tone: 'danger', text: c.lacks.message, action: { text: 'Open Sign-in', onClick: () => s.go({ screen: 'sign-in' }) } });
  for (const cost of c.costs) ui.callout(box, { tone: 'warning', text: cost });
  if (c.found?.length) {
    ui.sectionHeading(box, { title: 'Found in your account, and kept', level: 3 });
    list(box, c.found);
  }
  if (c.creates.length) {
    ui.sectionHeading(box, { title: 'What is made', level: 3 });
    list(box, c.creates);
  }
  if (c.runs?.length) {
    ui.sectionHeading(box, { title: 'What is run here', level: 3 });
    const ul = box.createEl('ul', { cls: 'deploy-list' });
    for (const r of c.runs) {
      const li = ul.createEl('li');
      li.createEl('code', { text: r.command });
      li.appendText(`, in ${r.folder}`);
    }
  }
  if (c.after?.length) {
    ui.sectionHeading(box, { title: 'What you do once, after', level: 3 });
    list(box, c.after);
  }
  ui.sectionHeading(box, { title: 'What is sent', level: 3 });
  if (isApp) {
    const extra = [...(c.data ? ['its saved data'] : []), ...(c.settings ? ['its settings'] : [])];
    fold(box, `${count(c.notes.length, 'note')}${extra.length ? `, ${extra.join(' and ')}` : ''}`, 'Only for these people', c.notes);
  }
  const size = `${count(c.files.length, 'file')}, ${sizeText(c.files.reduce((n, f) => n + f.size, 0))}`;
  if (isWorker) box.createDiv({ cls: 'deploy-fact', text: workerText(c, size) });
  else fold(box, size, source.kind === 'site' ? 'Anyone can download' : provider.form.files, c.files.map((f) => `${f.path}, ${sizeText(f.size)}`));
  for (const fact of c.facts) box.createDiv({ cls: 'deploy-fact', text: fact });
  const end = ui.toolbar(box);
  end.addClass('deploy-end');
  // Something has to be set up first: look again when it is.
  if (c.first?.length || c.lacks) return void ui.button(end, { text: 'Check again', variant: 'primary', onClick: () => (s.forget(), s.redraw()) });
  const b = ui.button(end, { text: c.takesOver ? 'Complete' : 'Put online', variant: 'primary', onClick: () => {
    b.setDisabled(true);
    sent();
    // The row in the list shows how it goes, and the error when it fails.
    s.deploys.put(request).catch((e) => {
      if (!s.deploys.state.all().some((o) => o.error === (e as Error).message)) ui.notice((e as Error).message, { kind: 'error' });
    });
    s.go({ screen: 'online' });
  } });
}

/** Wrangler packs the Worker's code, so only its page files can be counted, and the command makes those again. */
function workerText(c: Checked, size: string): string {
  if (c.runs?.length) return `The Worker’s code, and the page files the command makes (${c.files.length ? `${size} now` : 'none now'}). No notes.`;
  return c.files.length ? `The Worker’s code, and its page files (${size}). No notes.` : 'The Worker’s code. No notes.';
}

function list(parent: HTMLElement, items: string[]): void {
  const ul = parent.createEl('ul', { cls: 'deploy-list' });
  for (const text of items) ul.createEl('li', { text });
}

function fold(parent: HTMLElement, title: string, summary: string, items: string[]): void {
  if (!items.length) return void parent.createDiv({ cls: 'deploy-fact', text: `${title}. ${summary}.` });
  const d = ui.disclosure(parent, { title, summary, open: false });
  list(d.body, items);
}
