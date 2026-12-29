// The settings page: this project's spaces, in the order of their icons.
import { PluginSettingTab, type App, type Plugin } from 'obsidian';
import { ui } from 'helenite';
import { isKind, type Space } from './spaces';

export interface SettingsHost {
  spaces(): readonly Space[];
  create(): Promise<void>;
  edit(space: Space): Promise<void>;
  move(space: Space, by: number): void;
  remove(space: Space): Promise<void>;
}

export function describe(space: Space): string {
  if (!isKind(space.kind)) return 'Made by a newer version of Spaces';
  if (space.kind === 'tickets') return 'Open tickets of this project';
  return `${space.kind === 'folder' ? 'Folder' : 'Base'}: ${space.source}`;
}

export class SpacesSettingTab extends PluginSettingTab {
  constructor(app: App, plugin: Plugin, private host: SettingsHost) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const section = ui.settings.section(containerEl, `Spaces of ${this.app.vault.getName()}`);
    const spaces = this.host.spaces();
    if (!spaces.length) ui.emptyState(section, 'No spaces yet.', { variant: 'inline' });
    const redraw = async (job: Promise<void> | void): Promise<void> => {
      await job;
      this.display();
    };
    spaces.forEach((space, i) => {
      const { controlEl } = ui.settings.summaryRow(section, { name: space.name, desc: describe(space), icon: space.icon });
      ui.button(controlEl, { variant: 'icon', icon: 'arrow-up', label: 'Move up', disabled: !i, onClick: () => redraw(this.host.move(space, -1)) });
      ui.button(controlEl, { variant: 'icon', icon: 'arrow-down', label: 'Move down', disabled: i === spaces.length - 1, onClick: () => redraw(this.host.move(space, 1)) });
      ui.button(controlEl, { variant: 'icon', icon: 'pencil', label: 'Edit', onClick: () => redraw(this.host.edit(space)) });
      ui.button(controlEl, { variant: 'icon', icon: 'trash-2', label: 'Delete', onClick: () => redraw(this.host.remove(space)) });
    });
    ui.button(new ui.settings.row(section).controlEl, { text: 'New space', icon: 'plus', onClick: () => redraw(this.host.create()) });
  }
}
