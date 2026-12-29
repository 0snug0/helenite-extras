// New space and Edit space: a name, an icon and what it shows.
import type { App } from 'obsidian';
import { ui } from 'helenite';
import { pickIcon } from './icons';
import { isKind, KIND_ICON, type Draft, type Kind, type Space } from './spaces';

export interface Sources {
  folders: string[];
  bases: string[];
}

const KIND_TEXT: Record<Kind, { text: string; detail: string }> = {
  folder: { text: 'Folder', detail: 'Its notes and folders, as a tree.' },
  base: { text: 'Base', detail: 'The notes a base finds, wherever they are.' },
  tickets: { text: 'Tickets', detail: 'Open tickets of this project. Those that need you come first.' },
};

const nameOf = (kind: Kind, source: string): string => (kind === 'tickets' ? 'Tickets' : (source.split('/').pop() ?? '').replace(/\.base$/, ''));

export function askSpace(app: App, sources: Sources, was?: Space): Promise<Draft | null> {
  let kind: Kind = was && isKind(was.kind) ? was.kind : 'folder';
  const picked: Record<Kind, string> = { folder: sources.folders[0] ?? '', base: sources.bases[0] ?? '', tickets: '' };
  if (was && isKind(was.kind)) picked[was.kind] = was.source;
  /** Until they are chosen, the name and the icon follow what it shows. */
  let name = was?.name;
  let icon = was?.icon;

  return ui.dialog<Draft>(app, {
    title: was ? 'Edit space' : 'New space',
    render: (body, ctx) => {
      const submit = was ? 'save' : 'create';
      const head = body.createDiv({ cls: 'spaces-dialog-name' });
      const slot = head.createDiv();
      const drawIcon = (): void => {
        slot.empty();
        ui.button(slot, {
          variant: 'icon', icon: icon ?? KIND_ICON[kind], label: 'Change icon',
          onClick: () => pickIcon(slot, icon ?? KIND_ICON[kind], (id) => {
            icon = id;
            drawIcon();
          }),
        });
      };
      drawIcon();
      const input = ui.textInput(head, {
        label: 'Name',
        value: name ?? '',
        onInput: (v) => (name = v.trim() ? v : undefined),
        onEnter: () => ctx.button(submit)?.el.click(),
      });

      ui.choiceList<Kind>(body, {
        label: 'What it shows',
        value: kind,
        options: (Object.keys(KIND_TEXT) as Kind[]).map((k) => ({ value: k, icon: KIND_ICON[k], ...KIND_TEXT[k] })),
        onChange: (k) => {
          kind = k;
          follow();
        },
      });
      const where = body.createDiv({ cls: 'spaces-dialog-source' });
      const follow = (): void => {
        if (!icon) drawIcon();
        input.placeholder = nameOf(kind, picked[kind]) || 'Name';
        where.empty();
        if (kind !== 'tickets') drawSource(where, kind === 'folder' ? sources.folders : sources.bases);
        ctx.button(submit)?.setDisabled(kind !== 'tickets' && !picked[kind]);
      };
      const drawSource = (parent: HTMLElement, all: string[]): void => {
        const label = kind === 'folder' ? 'Folder' : 'Base';
        const field = ui.field(parent, { label, fill: true });
        const gone = picked[kind] && !all.includes(picked[kind]);
        if (!all.length && !gone) {
          field.setHint(kind === 'folder' ? 'This project has no folders yet.' : 'This project has no bases yet. The Bases plugin makes them.');
          field.control.hidden = true;
          return;
        }
        ui.dropdown(field.control, {
          value: picked[kind],
          options: (gone ? [picked[kind], ...all] : all).map((path) => ({ value: path, text: path })),
          onChange: (path) => {
            picked[kind] = path;
            field.setError(null);
            input.placeholder = nameOf(kind, path);
          },
        });
        if (gone) field.setError(`This ${label.toLowerCase()} is gone. Pick another one.`);
      };
      follow();
      // The buttons are drawn after the body.
      queueMicrotask(() => ctx.button(submit)?.setDisabled(kind !== 'tickets' && !picked[kind]));
    },
    actions: [{
      id: was ? 'save' : 'create',
      text: was ? 'Save' : 'Create',
      variant: 'primary',
      onClick: (ctx) => {
        const source = picked[kind];
        ctx.close({ name: name?.trim() || nameOf(kind, source), icon: icon ?? KIND_ICON[kind], kind, source });
      },
    }],
  });
}
