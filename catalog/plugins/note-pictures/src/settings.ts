// Two rows over the vault's own attachment folder, which has no control of its own.
import { PluginSettingTab, type DropdownComponent, type TextComponent } from 'obsidian';
import { ui } from 'helenite';
import { FALLBACK, KEY, cleanFolder, currentValue, whereOf, type FolderConfig, type Where } from './folder';

type Config = FolderConfig & { setConfig(key: string, value: unknown): void };

export class PicturesSettingTab extends PluginSettingTab {
  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const vault = this.app.vault as unknown as Config;
    const value = currentValue(vault);
    const section = ui.settings.section(containerEl, 'Pictures');

    const where = new ui.settings.row(section).setName('Where pictures go');
    const describe = (v: string) =>
      where.setDesc(whereOf(v) === 'beside' && v.length > 2 ? `In “${v.slice(2)}” beside the note. Also used by other plugins that save files.` : 'Also used by other plugins that save files.');
    describe(value);

    const folder = new ui.settings.row(section).setName('Folder').setDesc('Made when the first picture is saved.');
    let text!: TextComponent;
    folder.addText((t) => {
      text = t;
      t.setPlaceholder(FALLBACK).setValue(whereOf(value) === 'folder' ? value : FALLBACK);
      t.inputEl.setAttribute('aria-label', 'Folder');
      t.onChange((typed) => {
        const clean = cleanFolder(typed);
        if (clean) vault.setConfig(KEY, clean);
      });
      // What is not a folder of the vault was not saved: show what was.
      t.inputEl.addEventListener('blur', () => {
        const saved = currentValue(vault);
        if (whereOf(saved) === 'folder') t.setValue(saved);
      });
    });
    folder.settingEl.toggle(whereOf(value) === 'folder');

    where.addDropdown((d: DropdownComponent) => {
      d.addOptions({ folder: 'A folder in the project', beside: 'Beside the note', root: 'The project folder' });
      d.setValue(whereOf(value)).onChange((choice) => {
        const next = choice === ('beside' satisfies Where) ? './' : choice === ('root' satisfies Where) ? '/' : (cleanFolder(text.getValue()) ?? FALLBACK);
        vault.setConfig(KEY, next);
        describe(next);
        folder.settingEl.toggle(choice === 'folder');
      });
    });
  }
}
