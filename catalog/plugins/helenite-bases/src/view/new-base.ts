// "New base": a name, and where its rows are.
import { TFolder, type App } from 'obsidian';
import { ui } from 'helenite';

export interface NewBase {
  name: string;
  kind: 'notes' | 'online';
}

export const cleanName = (s: string): string => s.replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '');

export function freePath(app: App, folder: string, name: string, extension: string): string {
  const base = folder && folder !== '/' ? `${folder}/` : '';
  for (let i = 1; ; i++) {
    const path = `${base}${name}${i > 1 ? ` ${i}` : ''}.${extension}`;
    if (!app.vault.getAbstractFileByPath(path)) return path;
  }
}

export function askNewBase(app: App, folder: TFolder | null, create: (b: NewBase) => Promise<boolean>): Promise<true | null> {
  let input: { value: string };
  let field: ReturnType<typeof ui.field>;
  let kind: NewBase['kind'] = 'notes';
  const where = folder && !folder.isRoot() ? `in ${folder.name}` : 'in this project';
  return ui.dialog<true>(app, {
    title: 'New base',
    render: (body, ctx) => {
      field = ui.field(body, { label: 'Name', fill: true });
      const el = ui.textInput(field.control, { placeholder: 'Places to visit', onInput: () => field.setError(null) });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing) ctx.button('create')?.el.click();
      });
      input = el;
      ui.choiceList<NewBase['kind']>(ui.field(body, { label: 'Rows', fill: true }).control, {
        label: 'Rows',
        indicator: 'radio',
        value: kind,
        options: [
          { value: 'notes', text: 'Notes', icon: 'file-text', detail: `Each row is a note ${where}. Nothing leaves this computer.` },
          { value: 'online', text: 'Online', icon: 'cloud', detail: 'Rows go in your own Cloudflare database, so your other computers see them too.', badge: { text: 'Free to 500 MB' } },
        ],
        onChange: (v) => (kind = v),
      });
    },
    actions: [{
      text: 'Create',
      id: 'create',
      variant: 'primary',
      onClick: async (ctx) => {
        const name = cleanName(input.value);
        if (!name) return field.setError('Enter a name.');
        if (await create({ name, kind })) ctx.close(true);
      },
    }],
  });
}
