// The list of what is online.
import { ui, type MenuItemSpec } from 'helenite';
import type { Status } from '../deploys';
import { waitsForTakeOver } from '../providers/cloudflare-made';
import type { Online } from '../providers/types';
import type { Screen } from './view';

const DOT: Record<Status, { tone: 'success' | 'warning' | 'danger'; label: string }> = {
  online: { tone: 'success', label: 'Online' },
  changed: { tone: 'warning', label: 'Changed here since the last update' },
  failed: { tone: 'danger', label: 'The last update failed' },
  never: { tone: 'danger', label: 'Not online yet' },
  removing: { tone: 'danger', label: 'Not fully removed' },
};

export function peopleText(o: Online): string {
  if (o.source.kind === 'worker') return 'Its own sign-in';
  if (!o.people) return 'Anyone';
  if (o.people.length === 1 && o.people[0] === o.account.toLowerCase()) return 'Only me';
  return o.people.length === 1 ? '1 person' : `${o.people.length} people`;
}

/** "2 hours ago"; a date after a week. */
export function ago(at: number, now = Date.now()): string {
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return 'just now';
  const say = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'} ago`;
  if (min < 60) return say(min, 'minute');
  if (min < 24 * 60) return say(Math.floor(min / 60), 'hour');
  if (min < 7 * 24 * 60) return say(Math.floor(min / (24 * 60)), 'day');
  const d = new Date(at);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) });
}

function statusText(o: Online, status: Status): string {
  if (status === 'changed') return 'changed since the last update';
  if (waitsForTakeOver(o)) return 'not taken over yet';
  if (status === 'failed') return 'update failed, the old version is still online';
  if (status === 'never') return 'not online yet';
  if (status === 'removing') return 'not fully removed';
  return `updated ${ago(o.at!)}`;
}

export function drawOnline(body: HTMLElement, s: Screen): void {
  const all = s.deploys.state.all();
  if (!all.length) {
    const empty = body.createDiv({ cls: 'deploy-empty' });
    ui.emptyState(empty, 'Nothing online');
    ui.button(empty, { text: 'Put online', variant: 'primary', onClick: () => s.go({ screen: 'new' }) });
    return;
  }
  drawTrouble(body, s, all);
  for (const o of all) drawNotes(body, s, o);
  for (const o of all) drawRow(body, s, o);
}

/** Why notes could not be brought back, once for all the apps it stopped (signed out, no connection). */
function drawTrouble(body: HTMLElement, s: Screen, all: Online[]): void {
  const by = new Map<string, Online[]>();
  for (const o of all) {
    const why = s.host.trouble.get(o.id);
    if (why && !o.error && !s.deploys.busy.has(o.id)) by.set(why, [...(by.get(why) ?? []), o]);
  }
  for (const [why, apps] of by) {
    const again = async () => {
      for (const o of apps) await s.host.bringBack(o);
    };
    ui.callout(body, { tone: 'warning', text: `${apps.map((o) => o.source.name).join(', ')}: could not bring back notes changed online. ${why}`, action: { text: 'Try again', onClick: () => void again() } });
  }
}

/** What the user has to know or do about one of them, in the provider's own words. */
function drawNotes(body: HTMLElement, s: Screen, o: Online): void {
  if (s.deploys.busy.has(o.id)) return;
  const { name } = o.source;
  if (o.error) ui.callout(body, { tone: 'danger', text: `${name}: ${o.error}`, action: { text: 'Try again', onClick: () => void (o.made.removing ? s.host.remove(o) : s.host.update(o)) } });
  if (o.todo) ui.callout(body, { tone: 'warning', text: `${name}: ${o.todo.text}`, action: { variant: 'icon', icon: 'arrow-up-right', label: 'Open the settings', onClick: () => s.host.openUrl(o.todo!.url) } });
}

function drawRow(body: HTMLElement, s: Screen, o: Online): void {
  const { host, deploys } = s;
  const busy = deploys.busy.get(o.id);
  const status = deploys.status(o);
  const provider = deploys.provider(o.provider);
  const isUp = o.at !== undefined && status !== 'removing';
  const open = { id: 'open', icon: 'arrow-up-right', label: 'Open', onClick: () => host.openUrl(o.url) };
  const who = { id: 'people', icon: 'users', label: 'Who can open it', onClick: () => void host.choosePeople(o) };
  const update = { id: 'update', icon: 'cloud-upload', label: 'Update', onClick: () => void host.update(o) };
  const secrets = { id: 'secrets', icon: 'key', label: 'Secrets', onClick: () => s.go({ screen: 'secrets', id: o.id }) };
  const change = status === 'removing' ? [] : [...(o.source.kind !== 'site' && o.people ? [who] : []), ...(o.source.kind === 'worker' && isUp ? [secrets] : []), update];
  const item = (a: typeof open) => ({ title: a.label, icon: a.icon, onClick: a.onClick });
  const more = (all: boolean): MenuItemSpec[] => [
    ...(all && isUp ? [item(open)] : []),
    ...(all || s.compact ? change.map((a) => ({ ...item(a), disabled: !!busy })) : []),
    ...(o.source.kind === 'app' && isUp ? [{ title: 'Bring changed notes back', icon: 'cloud-download', disabled: !!busy, onClick: () => void host.bringBack(o) }] : []),
    ...(o.url ? [{ title: 'Copy the address', icon: 'copy', onClick: () => host.copy(o.url) }] : []),
    ...provider.pages(o).map((p) => ({ title: `Open in ${p.name}`, icon: 'external-link', onClick: () => host.openUrl(p.url) })),
    { title: 'Remove…', icon: 'trash-2', danger: true, disabled: !!busy, onClick: () => void host.remove(o) },
  ];
  const sub = busy ? `${provider.name} · ${busy}` : s.compact ? provider.name : `${provider.name} · ${statusText(o, status)}`;
  const row = ui.listRow(body, {
    title: o.source.name,
    tag: peopleText(o),
    sub,
    tooltip: `${o.source.name}\n${o.people ? o.people.join(', ') : peopleText(o)}${o.url ? `\n${o.url}` : ''}`,
    dot: busy ? { tone: 'accent', label: busy, pulse: true } : waitsForTakeOver(o) ? { tone: 'danger', label: 'Not taken over yet' } : DOT[status],
    actions: [
      ...(isUp ? [open] : []),
      ...(busy || s.compact ? [] : change),
      { id: 'more', icon: 'ellipsis', label: 'More', onClick: () => {
        const at = row.querySelector('[data-action="more"]')!.getBoundingClientRect();
        ui.menu(more(false), { x: at.left, y: at.bottom });
      } },
    ],
    ...(isUp ? { onClick: open.onClick } : {}),
    menu: () => more(true),
  });
  row.dataset.deployFocus = o.id;
  for (const b of Array.from(row.querySelectorAll<HTMLElement>('[data-action]'))) b.dataset.deployFocus = `${b.dataset.action}:${o.id}`;
}
