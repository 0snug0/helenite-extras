// Worktrees: the folders agents worked in and left behind, and a way to remove those that hold nothing.
import { FileSystemAdapter, Plugin, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { Worktrees } from './model';
import { openTicket, readSessions, readTickets } from './queue';
import { sizeText, type Row } from './sort';
import { total, VIEW_TYPE, WorktreesView, type ViewHost } from './view';

export default class WorktreesPlugin extends Plugin implements ViewHost {
  private open = 0;
  private readonly plugin = (id: string): unknown => (this.app as any).plugins?.getPlugin?.(id);

  readonly model = new Worktrees({
    root: () => this.root(),
    roots: () => this.roots(),
    tickets: () => readTickets(this.plugin),
    sessions: () => readSessions(this.plugin),
    changed: (path) => {
      for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof WorktreesView) leaf.view.changed(path);
    },
  });

  async onload(): Promise<void> {
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new WorktreesView(leaf, this));
    this.addCommand({ id: 'open', name: 'Show', icon: 'folder-git-2', callback: () => void this.openView() });
    this.addCommand({ id: 'open-right', name: 'Show in right sidebar', icon: 'folder-git-2', callback: () => void this.openView(true) });
    this.registerEvent((this.app.workspace as any).on('work-queue:changed', () => void this.model.readSessions()));
    this.register(() => this.model.end());
  }

  private root(): string {
    const { adapter } = this.app.vault;
    return adapter instanceof FileSystemAdapter ? adapter.getBasePath() : (adapter as any).basePath ?? '';
  }

  /** The folders projects are opened from, this one first. */
  private async roots(): Promise<string[]> {
    const list = (window as any).helenite?.vaults?.list;
    const vaults: unknown = typeof list === 'function' ? await list() : [];
    if (!Array.isArray(vaults)) throw new Error('Helenite did not say');
    return [this.root(), ...vaults.map((v: { root?: string }) => v?.root ?? '')];
  }

  opened(): void {
    this.open++;
    // Restored with the window: tickets and sessions are known once the layout is back.
    this.app.workspace.onLayoutReady(() => {
      if (this.open) void this.model.check();
    });
  }

  closed(): void {
    if (--this.open <= 0) this.model.stop();
  }

  async openTicket(id: string): Promise<void> {
    if (!(await openTicket(this.plugin, id))) ui.notice(`Could not open ${id} in the work queue.`, { kind: 'error' });
  }

  showFolder(path: string): void {
    const show = (window as any).helenite?.external?.showItemInFolder;
    if (typeof show === 'function') show(path);
    else (window as any).require?.('electron')?.shell?.showItemInFolder(path);
  }

  showChanges(): ((path: string) => void) | null {
    const changes = this.plugin('changes') as { showCopy?(path: string): Promise<void> } | null | undefined;
    return typeof changes?.showCopy === 'function' ? (path) => void changes.showCopy!(path) : null;
  }

  async confirmRemove(rows: Row[]): Promise<void> {
    const one = rows.length === 1 ? rows[0]! : null;
    const { bytes, all } = total(this.model, rows);
    const size = bytes ? `, ${all ? '' : 'at least '}${sizeText(bytes)}${one ? '' : ' in all'}` : '';
    const ok = await ui.confirm(this.app, {
      title: one ? 'Remove this worktree?' : `Remove ${rows.length} worktrees?`,
      message: `${one ? `The folder of “${one.title}” is` : 'Their folders are'} deleted${size}. Builds, installed packages and other files git ignores go with ${one ? 'it' : 'them'}, for good. Every commit and branch stays.`,
      action: 'Remove',
      danger: true,
    });
    if (ok) await this.model.remove(rows);
  }

  private async openView(right = false): Promise<void> {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE).find((l) => !right || l.getRoot() === workspace.rightSplit);
    const leaf = existing ?? (right ? workspace.getRightLeaf(false) : workspace.getLeaf('tab'));
    if (!leaf) return;
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
  }
}
