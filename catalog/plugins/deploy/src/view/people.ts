// Who can use an app's database at a host: let someone in with a code, and shut one out.
import { Setting, type App } from 'obsidian';
import { ui } from 'helenite';
import type { Databases } from '../db/databases';
import { dayText } from './databases';
import type { Screen, ViewHost } from './view';

export function drawPeople(body: HTMLElement, s: Screen, id: string): void {
  const app = s.databases.apps().find((a) => a.id === id)?.name ?? id;
  const h = s.databases.record(id);
  if (!h) return void ui.emptyState(body.createDiv({ cls: 'deploy-empty' }), 'Only the Mac that moved this database can change who uses it.');
  const box = body.createDiv({ cls: 'deploy-form' });
  const rows = box.createDiv();
  for (const k of [...h.keys].sort((a, b) => Number(b.owner) - Number(a.owner) || a.at - b.at)) {
    const row = new Setting(rows).setName(k.name).setDesc(k.owner ? 'This Mac. It also updates the tables.' : `Let in ${dayText(k.at)}`);
    if (k.owner) continue;
    const out = ui.button(row.controlEl, { variant: 'icon', icon: 'user-x', label: 'Shut out', onClick: () => void ui.confirm(s.app, {
      title: `Shut out ${k.name}?`,
      message: `${k.name}’s code stops working at once. They keep the last copy of ${app}’s data they had. To let them in again, make a new code.`,
      action: 'Shut out', danger: true,
      onConfirm: () => s.databases.shutOut(id, k.name),
    }) });
    out.el.dataset.deployFocus = `out:${k.name}`;
  }
  box.createDiv({ cls: 'deploy-fact', text: h.keys.length > 1
    ? `Everyone here can read and change everything in ${app}. Shutting someone out works at once. They keep the last copy they had.`
    : `Only this Mac can use ${app}’s database. Let in your other Mac, or someone you trust with all of its data.` });
}

export async function letIn(obsidian: App, host: ViewHost, db: Databases, id: string): Promise<void> {
  const app = db.app(id).name;
  let name = '';
  const code = await ui.dialog<string>(obsidian, {
    title: 'Let someone in',
    render: (body, ctx) => {
      const f = ui.field(body, { label: 'Name', hint: 'A person or a device. Give each its own, so you can shut out one.', fill: true });
      ui.textInput(f.control, { onInput: (v) => ((name = v.trim()), ctx.setError(null)), onEnter: () => ctx.button('make')?.el.click() });
    },
    actions: [{ id: 'make', text: 'Make the code', variant: 'primary', onClick: async (ctx) => ctx.close(await db.letIn(id, name)) }],
  });
  if (!code) return;
  await ui.dialog<true>(obsidian, {
    title: `${name} is let in`,
    cancel: false,
    render: (body) => {
      body.createEl('p', { text: `Send this code to ${name} in a private message. It opens all of ${app}${app.endsWith('s') ? '’' : '’s'} data, and it is shown only now.` });
      ui.codeBlock(body, code, { title: `Code for ${name}`, onCopy: (c) => host.copy(c) });
    },
    actions: [{ id: 'done', text: 'Done', variant: 'primary', onClick: (ctx) => ctx.close(true) }],
  });
}
