// The settings page: the saved messages in your order.
import { PluginSettingTab, setTooltip, type App, type Plugin } from 'obsidian';
import { ui } from 'helenite';
import { hoverText, oneLine } from '../../earlier-messages/src/messages';
import type { Message } from './messages';

export interface SettingsHost {
  messages(): readonly Message[];
  reload(): Promise<void>;
  create(): Promise<boolean>;
  edit(message: Message): Promise<void>;
  move(message: Message, by: number): Promise<void>;
  remove(message: Message): Promise<void>;
}

export class SavedMessagesSettingTab extends PluginSettingTab {
  constructor(app: App, plugin: Plugin, private host: SettingsHost) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const head = ui.sectionHeading(containerEl, { title: 'Saved messages' });
    const list = containerEl.createDiv({ cls: 'saved-messages-settings' });
    // Only the rows are drawn again, so the page keeps its place.
    const redraw = async (job: Promise<unknown>): Promise<void> => {
      await job;
      this.rows(list, redraw);
    };
    ui.button(head.actions, { variant: 'icon', icon: 'plus', label: 'New saved message', onClick: () => redraw(this.host.create()) });
    this.rows(list, redraw);
    void redraw(this.host.reload());
  }

  private rows(list: HTMLElement, redraw: (job: Promise<unknown>) => Promise<void>): void {
    list.empty();
    const all = this.host.messages();
    if (!all.length) ui.emptyState(list, 'No saved messages yet.', { variant: 'inline' });
    all.forEach((m, i) => {
      const row = ui.settings.summaryRow(list, { name: m.name, desc: oneLine(m.text) });
      setTooltip(row.descEl, hoverText(m.text), { placement: 'top' });
      const act = (icon: string, label: string, job: () => Promise<void>, disabled = false) =>
        ui.button(row.controlEl, { variant: 'icon', icon, label, disabled, onClick: () => redraw(job()) });
      act('arrow-up', 'Move up', () => this.host.move(m, -1), !i);
      act('arrow-down', 'Move down', () => this.host.move(m, 1), i === all.length - 1);
      act('pencil', 'Edit', () => this.host.edit(m));
      act('trash-2', 'Delete', () => this.host.remove(m));
    });
  }
}
