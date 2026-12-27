import { PluginSettingTab, Setting, type App } from 'obsidian';
import { ui } from 'helenite';
import type GithubPlugin from './main';
import type { PrState } from './parse';
import type { VaultOverride } from './settings';

const SOURCE_VAULT = 'Override for this project.';
const SOURCE_GLOBAL = 'Global default.';

export class GithubSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: GithubPlugin) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    const p = this.plugin;
    const s = p.settings;

    /** Adds the source line and the icon: pin an override into this vault, or reset it to the global default. */
    const sourced = (row: Setting, key: keyof VaultOverride, desc: string): Setting => {
      const over = p.isOverridden(key);
      row.setDesc(`${over ? SOURCE_VAULT : SOURCE_GLOBAL}${desc ? ' ' + desc : ''}`);
      row.settingEl.toggleClass('github-overridden', over);
      row.addExtraButton((b) =>
        b
          .setIcon(over ? 'rotate-ccw' : 'pin')
          .setTooltip(over ? 'Reset to the global default' : 'Override in this project')
          .onClick(async () => {
            await p.writeOverride(key, over ? undefined : (s[key] as never));
            this.display();
          }),
      );
      return row;
    };

    const repo = ui.settings.section(containerEl, 'Repository');
    sourced(
      new Setting(repo).setName('Repository folder').addText((t) =>
        t.setPlaceholder('Project folder').setValue(s.repoPath).onChange(async (v) => p.setValue('repoPath', v.trim())),
      ),
      'repoPath',
      'Empty uses this project’s folder.',
    );
    new Setting(repo)
      .setName('GitHub repository')
      .setDesc('owner/name of the pull requests. Empty uses this folder’s origin remote.')
      .addText((t) =>
        t.setPlaceholder('owner/name').setValue(s.repo).onChange(async (v) => {
          s.repo = v.trim();
          await p.save();
        }),
      );
    new Setting(repo)
      .setName('GitHub account')
      .setDesc('The account label from Settings, Accounts, turned on for this project. Empty uses the only one available. No token is stored here.')
      .addText((t) =>
        t.setPlaceholder('Personal').setValue(s.accountLabel).onChange(async (v) => {
          s.accountLabel = v.trim();
          await p.save();
        }),
      );

    const lists = ui.settings.section(containerEl, 'Lists');
    sourced(
      new Setting(lists).setName('Pull requests to show').addDropdown((d) =>
        d
          .addOptions({ open: 'Open', closed: 'Closed', merged: 'Merged', all: 'All' })
          .setValue(s.prState)
          .onChange(async (v) => p.setValue('prState', v as PrState)),
      ),
      'prState',
      '',
    );
    sourced(
      new Setting(lists).setName('Pull request limit').addText((t) =>
        t.setValue(String(s.prLimit)).onChange(async (v) => p.setValue('prLimit', clamp(v, s.prLimit))),
      ),
      'prLimit',
      '1 to 100.',
    );
    sourced(
      new Setting(lists).setName('Commit limit').addText((t) =>
        t.setValue(String(s.commitLimit)).onChange(async (v) => p.setValue('commitLimit', clamp(v, s.commitLimit))),
      ),
      'commitLimit',
      '1 to 100.',
    );

    const status = ui.settings.section(containerEl, 'Status bar');
    new Setting(status).setName('Show the branch and its pull request').addToggle((t) =>
      t.setValue(s.showStatusBar).onChange(async (on) => {
        s.showStatusBar = on;
        await p.save();
        p.applyStatusBar();
      }),
    );
  }
}

function clamp(value: string, fallback: number): number {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(100, Math.max(1, n)) : fallback;
}

