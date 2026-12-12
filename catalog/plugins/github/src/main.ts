// github: a more integrated GitHub view for Helenite. Start with README.md.
import { Plugin, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { globalToSave, mergeSettings, withDefaults, type Settings } from './settings';
import { readVaultFile } from './settings-files';
import { store } from './store';
import { GithubSidebarView, VIEW_SIDEBAR } from './sidebar-view';
import { GithubDetailView, VIEW_DETAIL, openDetail } from './detail-view';
import { GithubSettingTab } from './settings-tab';
import { ghContext } from './context';

export default class GithubPlugin extends Plugin {
  /** The settings in use: global defaults with this vault's `github.json` on top. */
  declare settings: Settings;
  private saved: unknown = null;
  private vaultFile: unknown = null;
  private statusEl: HTMLElement | null = null;
  private timer: number | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();
    this.registerView(VIEW_SIDEBAR, (leaf: WorkspaceLeaf) => new GithubSidebarView(leaf, this));
    this.registerView(VIEW_DETAIL, (leaf: WorkspaceLeaf) => new GithubDetailView(leaf, this));
    this.addRibbonIcon('git-pull-request', 'GitHub', () => void this.openSidebar());
    this.addCommand({ id: 'open-sidebar', name: 'Open the GitHub sidebar', callback: () => void this.openSidebar() });
    this.addCommand({ id: 'refresh', name: 'Refresh the GitHub sidebar', callback: () => void this.refresh() });
    this.addCommand({ id: 'open-pull', name: 'Open a pull request by number', callback: () => void this.openPullByNumber() });
    this.addCommand({ id: 'current-pull', name: 'Open the pull request of this branch', callback: () => void this.openCurrentPull() });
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

  async openSidebar(): Promise<void> {
    const leaf = this.app.workspace.getRightLeaf(false);
    if (!leaf) return;
    await leaf.setViewState({ type: VIEW_SIDEBAR, active: true });
    this.app.workspace.revealLeaf(leaf);
  }

  /** Reloads every open sidebar. */
  async refresh(): Promise<void> {
    await this.loadSettings();
    store.invalidate();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_SIDEBAR)) {
      await (leaf.view as unknown as { reload?: () => Promise<void> }).reload?.();
    }
  }

  async openPullByNumber(): Promise<void> {
    const raw = await ui.prompt(this.app, { title: 'Open a pull request', label: 'Pull request number', placeholder: '42', action: 'Open' });
    const number = Number.parseInt(String(raw ?? '').replace(/^#/, ''), 10);
    if (Number.isFinite(number)) await openDetail(this.app, { kind: 'pull', number });
  }

  async openCurrentPull(): Promise<void> {
    try {
      const pr = await store.currentPull(ghContext(this.app, this.settings), { force: true });
      if (!pr) return void ui.notice('This branch has no pull request.');
      await openDetail(this.app, { kind: 'pull', number: pr.number });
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
