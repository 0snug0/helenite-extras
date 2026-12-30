// What a move costs, makes, sends and changes, before anything is made.
import { ui } from 'helenite';
import type { MoveDraft, MovePlan } from '../db/databases';
import type { DbDraft } from '../nav';
import type { Screen } from './view';

const names = (all: string[]) => new Intl.ListFormat('en').format(all);

export function drawMoveCheck(body: HTMLElement, s: Screen, d: DbDraft): void {
  if (d.to === 'shared') return void ui.errorState(body, 'Give the code in the form.');
  const draft = d as MoveDraft;
  const got = s.load('move-plan', () => s.databases.plan(draft));
  if (got.state === 'loading') return void ui.loadingState(body, 'Checking…');
  if (got.state === 'failed') return void ui.errorState(body, got.error, () => (s.forget(), s.redraw()));
  const p = got.value;
  const box = body.createDiv({ cls: 'deploy-form' });
  const heading = (title: string) => ui.sectionHeading(box, { title, level: 3 });
  const fact = (text: string) => box.createDiv({ cls: 'deploy-fact', text });
  const from = p.from.at === 'here' ? 'This Mac' : s.databases.host(p.from.host).name;
  ui.keyValue(box, [
    { key: 'What', value: p.app.name },
    { key: 'From', value: from },
    { key: 'To', value: p.host ? `${p.host.name}, ${p.place}` : 'This Mac' },
    ...(p.host ? [{ key: 'Signed in as', value: p.account }, { key: 'Who can use it', value: 'Only this Mac, until you let someone in' }] : [{ key: 'What it costs', value: 'Nothing' }]),
  ]);
  if (p.others.length) ui.callout(box, { tone: 'warning', text: p.host ? `${names(p.others)} ${p.others.length === 1 ? 'needs' : 'need'} a new code after this.` : `${names(p.others)} ${p.others.length === 1 ? 'loses' : 'lose'} access. A database on this Mac is for this Mac only.` });
  if (p.tooMuch) ui.callout(box, { tone: 'warning', text: p.tooMuch });
  if (p.host) {
    heading('What it costs');
    ui.keyValue(box, p.costs);
    fact('Prices from December 2026. This plugin cannot see which plan you have.');
    heading('What is made');
    list(box, p.creates);
    if (p.replaces) ui.callout(box, { tone: 'warning', text: `The older copy of ${p.app.name} in ${p.host.name} is replaced.` });
  }
  heading(p.host ? 'What is sent' : 'What is copied');
  fact(p.info.tables.map((t) => `${t.name} (${t.rows.toLocaleString('en')} ${t.rows === 1 ? 'row' : 'rows'})`).join(', ') || 'No tables yet.');
  heading('What changes');
  list(box, changes(p));
  fact(p.from.at === 'here' ? 'The database on this Mac is kept as a backup until you remove it.' : `The database in ${from} is closed and kept as a backup until you remove it.`);
  const end = ui.toolbar(box);
  end.addClass('deploy-end');
  const b = ui.button(end, { text: 'Move', variant: 'primary', onClick: async () => {
    b.setBusy(true);
    try {
      await s.databases.start(draft);
      s.go({ screen: 'moving', app: p.app.id });
    } catch (e) {
      b.setBusy(false);
      ui.notice((e as Error).message, { kind: 'error' });
    }
  } });
}

function changes(p: MovePlan): string[] {
  const { name } = p.app;
  const still = 'It cannot be changed while it moves, about a minute.';
  if (!p.host) return [`${name} works without the network again.`, still];
  return p.from.at === 'here' ? [`${name} needs the network to save. Without it you see the last copy.`, still, 'A script that opens the database file stops working.'] : [still];
}

function list(parent: HTMLElement, items: string[]): void {
  const ul = parent.createEl('ul', { cls: 'deploy-list' });
  for (const text of items) ul.createEl('li', { text });
}
