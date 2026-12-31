// What is asked before something at an address changes.
import type { App } from 'obsidian';
import { ui } from 'helenite';
import { problem, type Domains, type Look, type Problem } from '../domains';
import type { Online } from '../providers/types';

export const bare = (url: string): string => url.replace(/^https:\/\//, '');

export async function askReplace(app: App, o: Online, look: Look): Promise<boolean> {
  const yes = await ui.dialog<true>(app, {
    title: `Replace what is at ${look.host}?`,
    focus: 'cancel',
    render: (body) => {
      body.createEl('p', { text: `The address opens ${o.source.name} from now on, and stops opening what it does today:` });
      const ul = body.createEl('ul');
      for (const x of look.inUse) ul.createEl('li', { text: x.then ?? x.text });
      body.createEl('p', { text: 'Removing the address later does not bring these back.' });
    },
    actions: [{ id: 'replace', text: 'Replace', variant: 'danger', onClick: (ctx) => ctx.close(true) }],
  });
  return yes === true;
}

export async function askRemoveDomain(app: App, domains: Domains, o: Online): Promise<Problem | null> {
  let trouble: Problem | null = null;
  const { host, state } = o.domain!;
  const stays = `${o.source.name} stays online at ${bare(o.url)}.`;
  await ui.confirm(app, {
    title: `Remove ${host}?`,
    message: state === 'adding' ? `It is not added any further. ${stays}` : `${host} stops working. ${stays}\n\nThe certificate stays in Cloudflare.`,
    action: 'Remove',
    danger: true,
    onConfirm: async () => {
      try {
        const left = await domains.remove(o);
        if (left) ui.notice(left);
      } catch (e) {
        const p = problem(e);
        if (!p.link) throw new Error(p.text);
        trouble = p;
      }
    },
  });
  return trouble;
}
