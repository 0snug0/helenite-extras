// Saved messages: `;` in an empty message box lists messages you saved under short names, and a pick fills the box.
import { Plugin, setTooltip } from 'obsidian';
import { ui } from 'helenite';
import { savedBox, type MessageBox } from './box';
import { askMessage } from './dialog';
import { add, edit, move, remove, type Message } from './messages';
import { SavedMessagesSettingTab, type SettingsHost } from './settings';
import { Store } from './store';

export default class SavedMessagesPlugin extends Plugin implements SettingsHost {
  private store!: Store;
  /** The message box that had the cursor last: the command palette takes the cursor away. */
  private box: MessageBox | null = null;

  async onload(): Promise<void> {
    let on = true;
    this.register(() => (on = false));
    const { adapter } = this.app.vault;
    const file = (name: string): string => `${this.manifest.dir || `${this.app.vault.configDir}/plugins/${this.manifest.id}`}/${name}`;
    this.store = new Store({
      load: () => this.loadData(),
      save: (data) => this.saveData(data),
      raw: async () => ((await adapter.exists(file('data.json'))) ? adapter.read(file('data.json')) : null),
      keep: (raw) => adapter.write(file('data.damaged.json'), raw),
    });
    // Every editor loads this, notes too: it acts only inside a message box (`.hel-composer`).
    this.registerEditorExtension(savedBox({
      on: () => on,
      messages: () => this.store.messages,
      reload: () => this.store.load(),
      create: () => this.create(),
      focused: (box) => (this.box = box),
      tooltip: (el, text) => setTooltip(el, text, { placement: 'top' }),
    }));
    this.addSettingTab(new SavedMessagesSettingTab(this.app, this, this));
    this.addCommand({
      id: 'save',
      name: 'Save this message',
      icon: 'message-square-plus',
      checkCallback: (checking) => {
        const text = this.box?.shown() ? this.box.text() : '';
        if (!text.trim()) return false;
        if (!checking) void this.create(text);
        return true;
      },
    });
    await this.store.load();
  }

  messages(): readonly Message[] {
    return this.store.messages;
  }

  reload(): Promise<void> {
    return this.store.load();
  }

  async create(text = ''): Promise<boolean> {
    const draft = await askMessage(this.app, { title: 'New saved message', text });
    if (!draft) return false;
    await this.store.change((all) => add(all, draft));
    return true;
  }

  async edit(message: Message): Promise<void> {
    const draft = await askMessage(this.app, { title: 'Edit saved message', ...message });
    if (draft) await this.store.change((all) => edit(all, message.id, draft));
  }

  move(message: Message, by: number): Promise<void> {
    return this.store.change((all) => move(all, message.id, by));
  }

  async remove(message: Message): Promise<void> {
    const sure = await ui.confirm(this.app, { title: 'Delete saved message', message: `Delete “${message.name}”?`, action: 'Delete', danger: true });
    if (sure) await this.store.change((all) => remove(all, message.id));
  }
}
