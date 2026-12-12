// github: a more integrated GitHub view for Helenite. Start with README.md.
import { Plugin, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { globalToSave, isOverridden, mergeSettings, withDefaults, withOverride, type Settings, type VaultOverride } from './settings';
import { readVaultFile, writeVaultFile } from './settings-files';
import { store } from './store';
import { GithubView } from './view/github-view';
import { VIEW_GITHUB, openGithub, openInSidebar } from './nav';
import { GithubSettingTab } from './settings-tab';
import { ghContext } from './context';
import { GithubWidgetView, VIEW_WIDGET } from './widget/view';
import { renderBlock } from './widget/block';

export default class GithubPlugin extends Plugin {
  /** The settings in use: global defaults with this vault's `github.json` on top. */
  declare settings: Settings;
  private saved: unknown = null;
  private vaultFile: unknown = null;
  private statusEl: HTMLElement | null = null;
  private timer: number | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.registerView(VIEW_GITHUB, (leaf: WorkspaceLeaf) => new GithubView(leaf, this));
    this.registerView(VIEW_WIDGET, (leaf: WorkspaceLeaf) => new GithubWidgetView(leaf, this));
    this.registerMarkdownCodeBlockProcessor('github-widget', (source, el, ctx) => renderBlock(this, source, el, ctx));
    this.addCommand({ id: 'add-widget', name: 'Add the GitHub widget to the side panel', callback: () => void this.addWidget() });
    // The ribbon opens the full view; in a side panel the same view just draws compact.
    this.addRibbonIcon('git-pull-request', 'GitHub', () => void openGithub(this.app, { screen: 'pulls' }));
    this.addCommand({ id: 'open', name: 'Open the GitHub view', callback: () => void openGithub(this.app, { screen: 'pulls' }) });
    this.addCommand({ id: 'open-sidebar', name: 'Open in right sidebar', callback: () => void openInSidebar(this.app) });
    this.addCommand({ id: 'refresh', name: 'Refresh the GitHub view', callback: () => void this.refresh() });
    this.addSettingTab(new GithubSettingTab(this.app, this));
    this.statusEl = this.addStatusBarItem();
    this.statusEl.addClass('github-status');
    this.statusEl.addEventListener('click', () => void this.openCurrentPull());
    this.registerInterval(window.setInterval(() => this.applyStatusBar(), 5 * 60_000));
    this.app.workspace.onLayoutReady(() => this.applyStatusBar());
  }

  onunload(): void {
    this.statusEl?.remove();
  }

  /** Reads data.json and the vault file again. */
  async loadSettings(): Promise<void> {
    this.saved = await this.loadData();
    this.vaultFile = await readVaultFile(this.app);
    this.settings = mergeSettings(this.saved, this.vaultFile);
  }

  /** Saves to data.json; a setting this vault overrides keeps its global value there. */
  async save(): Promise<void> {
    const next = globalToSave(this.settings, withDefaults(this.saved), this.vaultFile);
    this.saved = next;
    await this.saveData(next);
  }

  /** The saved global defaults (what the settings fall back to without a vault override). */
  globalSettings(): Settings {
    return withDefaults(this.saved);
  }

  /** Whether this vault's `github.json` overrides `key`. */
  isOverridden(key: keyof VaultOverride): boolean {
    return isOverridden(this.vaultFile, key);
  }

  /** Sets one overridable setting where it lives now: in the vault file when overridden, else in the global defaults. */
  async setValue<K extends keyof VaultOverride>(key: K, value: Settings[K]): Promise<void> {
    this.settings[key] = value;
    if (this.isOverridden(key)) await this.writeOverride(key, value);
    else await this.save();
  }

  /** Overrides `key` in this vault with `value`, or with `undefined` removes the override (back to the global default). */
  async writeOverride<K extends keyof VaultOverride>(key: K, value: Settings[K] | undefined): Promise<void> {
    this.vaultFile = withOverride(this.vaultFile, key, value);
    await writeVaultFile(this.app, this.vaultFile as Record<string, unknown>);
    this.settings = mergeSettings(this.saved, this.vaultFile);
    store.invalidate();
  }

  /** Shows the widget in the right side panel, reusing one that is already there. */
  async addWidget(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_WIDGET)[0];
    const leaf = existing ?? this.app.workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_WIDGET, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }

  /** Reloads every open GitHub view. */
  async refresh(): Promise<void> {
    await this.loadSettings();
    store.invalidate();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_GITHUB)) await (leaf.view as GithubView).load();
  }

  async openPullByNumber(): Promise<void> {
    const raw = await ui.prompt(this.app, { title: 'Open a pull request', label: 'Pull request number', placeholder: '42', action: 'Open' });
    const number = Number.parseInt(String(raw ?? '').replace(/^#/, ''), 10);
    if (Number.isFinite(number)) await openGithub(this.app, { screen: 'pull', number });
  }

  async openCurrentPull(): Promise<void> {
    try {
      const pr = await store.currentPull(ghContext(this.app, this.settings), { force: true });
      if (!pr) return void ui.notice('This branch has no pull request.');
      await openGithub(this.app, { screen: 'pull', number: pr.number });
    } catch (e) {
      ui.notice((e as Error).message, { kind: 'error' });
    }
  }

  /** Shows the branch, and its pull request when there is one, in the status bar. */
  async applyStatusBar(): Promise<void> {
    const el = this.statusEl;
    if (!el) return;
    if (!this.settings.showStatusBar) {
      el.hide();
      return;
    }
    el.show();
    try {
      const ctx = ghContext(this.app, this.settings);
      const branch = await store.currentBranch(ctx);
      const pr = await store.currentPull(ctx).catch(() => null);
      el.setText(pr ? `${branch} · PR #${pr.number}` : branch);
      el.title = 'Open the pull request of this branch';
    } catch {
      el.setText('GitHub');
      el.title = 'Not a git repository, or gh is not set up. Check the GitHub settings.';
    }
  }
}
