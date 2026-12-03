import { PluginSettingTab, Setting, type App } from 'obsidian';
import { ui } from 'helenite';
import type GithubPlugin from './main';
import type { PrState } from './parse';

export class GithubSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: GithubPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const s = this.plugin.settings;
    const save = () => this.plugin.save();

    const repo = ui.settings.section(containerEl, 'Repository');
    new Setting(repo)
      .setName('Repository folder')
      .setDesc('The folder of the git repository. Empty uses this vault’s folder.')
      .addText((t) =>
        t.setPlaceholder('Vault folder').setValue(s.repoPath).onChange(async (v) => {
          s.repoPath = v.trim();
          await save();
        }),
      );
    new Setting(repo)
      .setName('GitHub CLI')
      .setDesc('The command for gh. Sign in first with "gh auth login" in a terminal.')
      .addText((t) =>
        t.setPlaceholder('gh').setValue(s.ghPath).onChange(async (v) => {
          s.ghPath = v.trim() || 'gh';
          await save();
        }),
      );

    const lists = ui.settings.section(containerEl, 'Lists');
    new Setting(lists)
      .setName('Pull requests to show')
      .addDropdown((d) =>
        d
          .addOptions({ open: 'Open', closed: 'Closed', merged: 'Merged', all: 'All' })
          .setValue(s.prState)
          .onChange(async (v) => {
            s.prState = v as PrState;
            await save();
          }),
      );
    new Setting(lists)
      .setName('Pull request limit')
      .setDesc('1 to 100.')
      .addText((t) =>
        t.setValue(String(s.prLimit)).onChange(async (v) => {
          s.prLimit = clamp(v, s.prLimit);
          await save();
        }),
      );
    new Setting(lists)
      .setName('Commit limit')
      .setDesc('1 to 100.')
      .addText((t) =>
        t.setValue(String(s.commitLimit)).onChange(async (v) => {
          s.commitLimit = clamp(v, s.commitLimit);
          await save();
        }),
      );

    const status = ui.settings.section(containerEl, 'Status bar');
    new Setting(status)
      .setName('Show the branch and its pull request')
      .addToggle((t) =>
        t.setValue(s.showStatusBar).onChange(async (on) => {
          s.showStatusBar = on;
          await save();
          this.plugin.applyStatusBar();
        }),
      );
  }
}

function clamp(value: string, fallback: number): number {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(100, Math.max(1, n)) : fallback;
}
