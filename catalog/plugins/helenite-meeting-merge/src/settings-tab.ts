// The settings page: which notes are meetings, how they are matched, and how summaries are combined.
import { Platform, PluginSettingTab, Setting, type App, type Plugin } from 'obsidian';
import { DEFAULTS, parseList, type Generator, type Settings } from './settings';
import { confirm, hel, section } from './ui';

export interface SettingsHost extends Plugin {
  settings: Settings;
  update(patch: Partial<Settings>): Promise<void>;
  resetSettings(): Promise<void>;
}

type KeyField = 'typeKey' | 'eventIdKey' | 'dateKey' | 'startKey' | 'attendeesKey' | 'aliasKey';

const KEYS: { key: KeyField; name: string; desc: string }[] = [
  { key: 'typeKey', name: 'Type', desc: 'The property that says a note is a meeting.' },
  { key: 'eventIdKey', name: 'Event id', desc: 'The calendar event id. Notes with the same id are the same meeting.' },
  { key: 'dateKey', name: 'Date', desc: 'The meeting date, YYYY-MM-DD. Without it, the date at the start of the file name is used.' },
  { key: 'startKey', name: 'Start time', desc: 'The start time, HH:MM.' },
  { key: 'attendeesKey', name: 'Attendees', desc: 'The list of attendees. On a merge, the note with more attendees stays.' },
  { key: 'aliasKey', name: 'Alias', desc: 'Other titles of the note, compared as well as the file name.' },
];

export class MeetingMergeSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: SettingsHost) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    const s = this.plugin.settings;
    containerEl.empty();

    const meetings = section(containerEl, 'Meetings', 'Which notes are meeting notes.');
    new Setting(meetings)
      .setName('Folder')
      .setDesc('A glob over vault paths: ** is any depth, * any name in one folder. Empty: the whole vault.')
      .addText((t) => t.setPlaceholder(DEFAULTS.folder).setValue(s.folder).onChange((v) => void this.plugin.update({ folder: v.trim() })));
    new Setting(meetings)
      .setName('Note type')
      .setDesc(`Only notes whose ${s.typeKey} property is this. Empty: every note in the folder.`)
      .addText((t) => t.setPlaceholder(DEFAULTS.typeValue).setValue(s.typeValue).onChange((v) => void this.plugin.update({ typeValue: v.trim() })));
    const names = () => KEYS.map((k) => this.plugin.settings[k.key]).join(', ');
    const keysRow = (page: HTMLElement) => {
      for (const k of KEYS) {
        new Setting(page)
          .setName(k.name)
          .setDesc(k.desc)
          .addText((t) =>
            t
              .setPlaceholder(DEFAULTS[k.key])
              .setValue(this.plugin.settings[k.key])
              .onChange((v) => void this.plugin.update({ [k.key]: v.trim() || DEFAULTS[k.key] } as Partial<Settings>)),
          );
      }
    };
    if (hel) hel.ui.settings.subpageRow(this.app, meetings, { name: 'Property names', desc: names(), title: 'Property names', render: keysRow });
    else keysRow(section(containerEl, 'Property names'));

    const matching = section(containerEl, 'Matching', 'Notes with the same event id are always the same meeting. Without one, notes on the same date are matched by start time, then by title.');
    new Setting(matching)
      .setName('Start time window')
      .setDesc('Notes that start this many minutes apart or less are the same meeting.')
      .addSlider((sl) => sl.setLimits(0, 120, 5).setValue(s.timeWindow).setDynamicTooltip().onChange((v) => void this.plugin.update({ timeWindow: v })));
    new Setting(matching)
      .setName('Title similarity')
      .setDesc('How alike two titles must be, in percent, after case and separators such as _ - <> are ignored.')
      .addSlider((sl) =>
        sl
          .setLimits(50, 100, 5)
          .setValue(Math.round(s.titleThreshold * 100))
          .setDynamicTooltip()
          .onChange((v) => void this.plugin.update({ titleThreshold: v / 100 })),
      );

    const summary = section(containerEl, 'Combined summary', 'A note with two or more filled source sections gets one Summary block at the top. Text outside the block is never changed.');
    new Setting(summary)
      .setName('Source sections')
      .setDesc('The marker names of the generated summaries to combine (<!-- BEGIN NAME -->), separated by commas.')
      .addText((t) => t.setPlaceholder(DEFAULTS.sources.join(', ')).setValue(s.sources.join(', ')).onChange((v) => void this.plugin.update({ sources: parseList(v) })));
    new Setting(summary)
      .setName('Summarize with')
      .setDesc('Model-free joins the sources heading by heading and drops near-duplicate points. A command gets the sources on stdin and writes the summary; if it fails, the model-free summary is used.')
      .addDropdown((d) =>
        d
          .addOption('model-free', 'Model-free merge')
          .addOption('command', 'A command (desktop)')
          .setValue(s.generator)
          .onChange(async (v) => {
            await this.plugin.update({ generator: v as Generator });
            this.display();
          }),
      );
    if (s.generator === 'command') {
      new Setting(summary)
        .setName('Command')
        .setDesc(Platform.isDesktopApp ? 'Run in your login shell, in the vault folder, with a 2 minute limit.' : 'Commands run only in the desktop app; here the model-free summary is used.')
        .addText((t) => t.setPlaceholder(DEFAULTS.command).setValue(s.command).onChange((v) => void this.plugin.update({ command: v })));
    }
    new Setting(summary)
      .setName('Update when sources change')
      .setDesc('Combine the summaries again a few seconds after a source section of a meeting note changes.')
      .addToggle((t) => t.setValue(s.autoOnModify).onChange((v) => void this.plugin.update({ autoOnModify: v })));
    new Setting(summary)
      .setName('Collapse sources in reading view')
      .setDesc('In notes with a combined summary, the source sections start collapsed; click a source heading to show them.')
      .addToggle((t) => t.setValue(s.foldSources).onChange((v) => void this.plugin.update({ foldSources: v })));

    const reset = section(containerEl, 'Reset');
    new Setting(reset)
      .setName('Reset settings')
      .setDesc('Put every setting on this page back to its default.')
      .addButton((b) =>
        b
          .setButtonText('Reset')
          .setWarning()
          .onClick(async () => {
            const ok = await confirm(this.app, { title: 'Reset settings', message: 'Reset every Meeting Merge setting to its default? This cannot be undone.', action: 'Reset', danger: true });
            if (!ok) return;
            await this.plugin.resetSettings();
            this.display();
          }),
      );
  }
}
