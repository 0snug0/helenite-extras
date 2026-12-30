// The apps' databases and where each is.
import { ui, type MenuItemSpec } from 'helenite';
import type { AppState } from '../db/databases';
import type { Hosted } from '../db/host';
import { sizeText } from './check';
import type { Screen } from './view';

export const rowsText = (n: number) => `${n.toLocaleString('en')} ${n === 1 ? 'row' : 'rows'}`;
export const total = (info: { tables: { rows: number }[] }) => info.tables.reduce((n, t) => n + t.rows, 0);
/** "28 December", or "today, 09:14". */
export function dayText(at: string | number): string {
  const d = new Date(at);
  if (d.toDateString() === new Date().toDateString()) return `today, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
}

export function drawDatabases(body: HTMLElement, s: Screen): void {
  const got = s.load('databases', () => s.databases.list());
  if (got.state === 'loading') return void ui.loadingState(body, 'Reading the databases…');
  if (got.state === 'failed') return void ui.errorState(body, got.error, () => (s.forget(), s.redraw()));
  if (!got.value.length) return void ui.emptyState(body.createDiv({ cls: 'deploy-empty' }), 'No app in this project has a database.');
  for (const a of got.value) drawNote(body, s, a);
  for (const a of got.value) drawRow(body, s, a);
}

/** What the user has to know or do about one of them. */
function drawNote(body: HTMLElement, s: Screen, { app, where }: AppState): void {
  if (where.at === 'hosted' && where.state === 'paused') {
    const h = s.databases.record(app.id);
    const copy = where.copied ? `You see the copy from ${dayText(where.copied)} and cannot change it.` : 'It cannot be read until then.';
    ui.callout(body, { tone: 'warning', text: `${app.name}: Supabase paused this database after a week with little use. ${copy} Press Resume project in Supabase.`, action: { variant: 'icon', icon: 'external-link', label: 'Open Supabase', onClick: () => s.host.openUrl(h ? s.databases.host('supabase').page(h) : 'https://supabase.com/dashboard') } });
  }
  const left = s.databases.unfinished(app.id);
  if (left) ui.callout(body, { tone: 'danger', text: `${app.name}: the move to ${left.to === 'here' ? 'this Mac' : s.databases.host(left.to).name} did not finish. It still uses the database it had.`, action: { variant: 'icon', icon: 'arrow-up-right', label: 'Show the move', onClick: () => s.go({ screen: 'moving', app: app.id }) } });
}

function look(s: Screen, { app, where, info, error }: AppState): { tone: 'default' | 'success' | 'warning' | 'danger' | 'accent'; label: string; sub: string; pulse?: boolean } {
  const move = s.databases.moves.get(app.id)?.move;
  if (move?.state === 'working') return { tone: 'accent', label: 'Moving', pulse: true, sub: `Moving · ${move.steps.find((x) => x.state === 'working')?.title ?? 'starting'}` };
  if (error) return { tone: 'danger', label: 'Could not be read', sub: error };
  const size = info ? `${sizeText(info.size)} · ${rowsText(total(info))}` : '';
  if (where.at === 'here') return { tone: 'default', label: 'On this Mac only', sub: size };
  const copy = where.copied ? ` · copy from ${dayText(where.copied)}` : '';
  if (where.state === 'paused') return { tone: 'danger', label: 'Paused by Supabase', sub: `Paused${copy}` };
  if (where.state === 'offline') return { tone: 'warning', label: 'No connection', sub: `No connection${copy}` };
  if (where.state === 'needs-code') return { tone: 'warning', label: 'Needs a code', sub: 'Needs a code from who shared it' };
  if (where.state === 'moved') return { tone: 'warning', label: 'Moved to another place', sub: 'It was moved. Ask for a new code' };
  const people = s.databases.record(app.id)?.keys.length;
  return { tone: 'success', label: 'Connected', sub: s.compact || !people ? size : `${size} · ${people} can use it` };
}

function drawRow(body: HTMLElement, s: Screen, a: AppState): void {
  const { app, where } = a;
  const { databases: db } = s;
  const l = look(s, a);
  const h = db.record(app.id);
  const moving = db.moving(app.id);
  const people = { id: 'people', icon: 'users', label: 'Who can use it', onClick: () => s.go({ screen: 'db-people', app: app.id }) };
  const move = { id: 'move', icon: 'arrow-right-left', label: 'Move', onClick: () => s.go({ screen: 'move', move: { app: app.id, to: where.at === 'here' ? 'cloudflare' : 'here', place: '' } }) };
  const code = { id: 'code', icon: 'key', label: 'Enter a code', onClick: () => s.go({ screen: 'move', move: { app: app.id, to: 'shared', place: '' } }) };
  const show = { id: 'show', icon: 'arrow-up-right', label: 'Show the move', onClick: () => s.go({ screen: 'moving', app: app.id }) };
  const needsCode = where.at === 'hosted' && (where.state === 'needs-code' || where.state === 'moved');
  const main = moving ? [show] : a.error ? [] : [...(h ? [people] : []), ...(needsCode ? [code] : where.at === 'here' || where.owner ? [move] : [])];
  const old = moving ? [] : db.old(app.id);
  const rest: MenuItemSpec[] = [
    ...(h ? [{ title: `Open in ${db.host(h.host).name}`, icon: 'external-link', onClick: () => s.host.openUrl(db.host(h.host).page(h)) }] : []),
    ...old.map((o) => ({ title: `Remove the backup in ${db.host(o.host).name}…`, icon: 'trash-2', danger: true, onClick: () => void removeOld(s, o) })),
    ...(where.backup && !moving && where.at === 'hosted' ? [{ title: 'Remove the backup on this Mac…', icon: 'trash-2', danger: true, onClick: () => void dropBackup(s, a) }] : []),
  ];
  const menu = (all: boolean): MenuItemSpec[] => [...(all || s.compact ? main.map((x) => ({ title: x.label, icon: x.icon, onClick: x.onClick })) : []), ...rest];
  const more = menu(false).length ? [{ id: 'more', icon: 'ellipsis', label: 'More', onClick: () => {
    const at = row.querySelector('[data-action="more"]')!.getBoundingClientRect();
    ui.menu(menu(false), { x: at.left, y: at.bottom });
  } }] : [];
  const place = a.error ? undefined : where.at === 'here' ? 'This Mac' : db.host(where.host).name;
  const row = ui.listRow(body, {
    title: app.name, ...(place ? { tag: place } : {}), sub: l.sub, tooltip: `${app.name}\n${l.sub}`, dot: { tone: l.tone, label: l.label, pulse: l.pulse },
    actions: [...(s.compact ? [] : main), ...more],
    ...(moving ? { onClick: show.onClick } : {}),
    ...(menu(true).length ? { menu: () => menu(true) } : {}),
  });
  row.addClass('deploy-provider');
  row.dataset.deployFocus = `db:${app.id}`;
  for (const b of Array.from(row.querySelectorAll<HTMLElement>('[data-action]'))) b.dataset.deployFocus = `${b.dataset.action}:db:${app.id}`;
}

function removeOld(s: Screen, h: Hosted): Promise<boolean> {
  const host = s.databases.host(h.host);
  return ui.confirm(s.app, {
    title: `Remove the backup of ${h.appName} in ${host.name}?`,
    message: `${h.name} is deleted in ${host.name}, with all its rows. ${h.appName} does not use it any more.`,
    action: 'Remove', danger: true,
    onConfirm: () => s.databases.delete(h),
  });
}

function dropBackup(s: Screen, { app, where }: AppState): Promise<boolean> {
  return ui.confirm(s.app, {
    title: `Remove ${app.name}’s backup on this Mac?`,
    message: `It has what ${app.name} held before it was moved, ${where.backup ? `on ${dayText(where.backup.at)}, ` : ''}${sizeText(where.backup?.size ?? 0)}. The database it uses now stays.`,
    action: 'Remove', danger: true,
    onConfirm: () => s.databases.dropBackup(app.id),
  });
}
