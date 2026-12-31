// Sign-in: the people and the Google client of all projects, and which of this project's apps use them.
import { Setting } from 'obsidian';
import { ui } from 'helenite';
import type { Online } from '../providers/types';
import { googleAddresses } from './sign-in-dialogs';
import type { Screen } from './view';

/** Someone is named for it, or it takes part in Sign-in. */
export const hasPeople = (s: Screen, o: Online): boolean => (o.source.kind === 'worker' ? s.deploys.signIn.takesPart(o) : o.source.kind !== 'site' && !!o.people);

export function whoText(s: Screen, o: Online, everyone: string): string {
  const isWorker = o.source.kind === 'worker';
  if (isWorker && !s.deploys.signIn.takesPart(o)) return 'Its own sign-in';
  const who = s.deploys.signIn.who(o);
  if (who !== 'own') return who === 'list' ? everyone : 'No one';
  if (!o.people) return 'Anyone';
  if (!isWorker && o.people.length === 1 && o.people[0] === o.account.toLowerCase()) return 'Only me';
  return o.people.length === 1 ? '1 person' : `${o.people.length} people`;
}

/** Which apps do not have what changed yet: one line for those that could not be changed, one for those not tried here. */
export function drawBehind(body: HTMLElement, s: Screen): void {
  const { signIn, state, busy } = s.deploys;
  const behind = state.all().filter((o) => signIn.behind(o) && !busy.has(o.id));
  const action = (text: string) => ({ action: { text, onClick: () => void s.host.applySignIn() } });
  for (const o of behind) {
    const why = signIn.failed.get(o.id);
    if (why) ui.callout(body, { tone: 'danger', text: `${o.source.name} still lets in the people from before. ${why}`, ...action('Try again') });
  }
  const rest = behind.filter((o) => !signIn.failed.has(o.id)).map((o) => o.source.name);
  if (rest.length) ui.callout(body, { tone: 'warning', text: `Sign-in changed. ${new Intl.ListFormat('en').format(rest)} ${rest.length === 1 ? 'does' : 'do'} not have that yet.`, ...action('Apply') });
}

/** Whether a stranger was refused, when that is not so or not known. */
export function drawDoor(body: HTMLElement, s: Screen, o: Online): void {
  if (!o.door || s.deploys.busy.has(o.id)) return;
  const { state, why } = o.door;
  const text = state === 'open' ? `${o.source.name} is open to strangers. ${why}` : state === 'odd' ? `${o.source.name} does not refuse strangers as it should. ${why}` : `Could not check that ${o.source.name} refuses strangers. ${why}`;
  ui.callout(body, { tone: state === 'unknown' ? 'warning' : 'danger', text, action: { text: 'Check again', onClick: () => void s.host.checkDoor(o) } });
}

export function drawSignIn(body: HTMLElement, s: Screen): void {
  const { signIn, state } = s.deploys;
  // What is known already stays on screen while it is read again.
  const read = s.load('sign-in', async () => (await signIn.read(), { secret: await signIn.hasSecret() }));
  const { people, google } = signIn.now;
  if (read.state === 'failed') return void ui.errorState(body, read.error, () => (s.forget(), s.redraw()));
  if (read.state === 'loading' && !people.length && !google) return void ui.loadingState(body, 'Reading…');
  const apps = state.all().filter((o) => hasPeople(s, o) || o.source.kind === 'worker');

  if (people.length) {
    ui.sectionHeading(body, { title: 'People', level: 3 });
    body.createDiv({ cls: 'deploy-fact', text: apps.length ? 'They can open every app below that says “Everyone here”.' : 'They can open every app you put online for “Everyone in Sign-in”.' });
    const rows = body.createDiv({ cls: 'deploy-rows' });
    for (const p of people) {
      const row = new Setting(rows).setName(p);
      if (people.length === 1) row.setDesc('Someone has to stay on the list.');
      else ui.button(row.controlEl, { variant: 'icon', icon: 'x', label: 'Remove', onClick: () => void s.host.dropPerson(p) }).el.dataset.deployFocus = `drop:${p}`;
    }
  } else {
    const empty = body.createDiv({ cls: 'deploy-empty' });
    ui.emptyState(empty, 'No one is on the list');
    ui.button(empty, { text: 'Add a person', variant: 'primary', onClick: () => void s.host.addPerson() });
  }

  ui.sectionHeading(body, { title: 'Google client', level: 3 });
  body.createDiv({ cls: 'deploy-fact', text: 'Apps with their own Worker sign people in with it.' });
  const where = read.state === 'loading' ? '' : read.value.secret ? (signIn.lasting ? ' Its secret is in your keychain.' : ' Its secret is kept until Helenite closes.') : ' Its secret is not on this computer.';
  const client = new Setting(body.createDiv({ cls: 'deploy-rows' })).setName('Client').setDesc(google ? `${google.id.slice(0, 4)}…apps.googleusercontent.com.${where}` : 'Not set');
  ui.button(client.controlEl, { variant: 'icon', icon: 'pencil', label: google ? 'Change' : 'Set', onClick: () => void s.host.changeClient().then((saved) => saved && s.here() && (s.forget(), s.redraw())) }).el.dataset.deployFocus = 'client';

  if (!apps.length) return;
  ui.sectionHeading(body, { title: 'Apps', level: 3 });
  drawBehind(body, s);
  for (const o of apps) drawDoor(body, s, o);
  for (const o of apps) drawApp(body, s, o);
}

function drawApp(body: HTMLElement, s: Screen, o: Online): void {
  const { signIn, busy } = s.deploys;
  const doing = busy.get(o.id);
  const uses = hasPeople(s, o);
  const later = uses && (o.source.kind === 'worker' ? !o.signedIn : o.at === undefined);
  const behind = signIn.behind(o);
  const method = s.deploys.provider(o.provider, o.source.kind).form.method ?? '';
  const [tone, label, sub] = doing ? (['accent', doing, doing] as const)
    : !uses ? (['default', 'Not used', 'Does not use this page yet'] as const)
      : later ? (['warning', 'Needs an update', 'Uses this page from its next update'] as const)
        : behind ? (['danger', 'Not changed yet', 'Not changed yet'] as const)
          : o.door && o.door.state !== 'unknown' ? (['danger', 'Does not refuse strangers', method] as const)
            : o.door ? (['warning', 'Could not be checked', method] as const)
              : (['success', 'Up to date', method] as const);
  const addresses = o.source.kind === 'worker' && uses ? googleAddresses(s.deploys, o) : [];
  const names = o.signedIn ? o.signedIn.people : o.people;
  const tag = whoText(s, o, 'Everyone here');
  const row = ui.listRow(body, {
    title: o.source.name,
    tag,
    sub,
    tooltip: `${o.source.name}\n${names?.length ? names.join(', ') : tag}`,
    dot: { tone, label, ...(doing ? { pulse: true } : {}) },
    actions: doing || !uses ? [] : [
      ...(addresses.length ? [{ id: 'copy', icon: 'copy', label: 'Copy the address for Google', onClick: () => {
        if (addresses.length === 1) return s.host.copy(addresses[0]!.url);
        const at = row.querySelector('[data-action="copy"]')!.getBoundingClientRect();
        ui.menu(addresses.map((a) => ({ title: new URL(a.url).host, icon: 'copy', onClick: () => s.host.copy(a.url) })), { x: at.left, y: at.bottom });
      } }] : []),
      { id: 'who', icon: 'users', label: 'Who can open it', onClick: () => void s.host.choosePeople(o) },
    ],
  });
  row.addClass('deploy-provider');
  row.dataset.deployFocus = `app:${o.id}`;
  for (const b of Array.from(row.querySelectorAll<HTMLElement>('[data-action]'))) b.dataset.deployFocus = `${b.dataset.action}:${o.id}`;
}
