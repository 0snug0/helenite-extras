// Changes: what an agent changed in a worktree, or what is not committed in the project, file by file.
import { FileSystemAdapter, Plugin, type WorkspaceLeaf } from 'obsidian';
import { readTickets } from '../../worktrees/src/queue';
import { ChangesView, VIEW_TYPE, type ViewHost } from './view';

export default class ChangesPlugin extends Plugin implements ViewHost {
  async onload(): Promise<void> {
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new ChangesView(leaf, this));
    this.addCommand({ id: 'open', name: 'Show', icon: 'file-diff', callback: () => void this.openView() });
    this.addCommand({ id: 'open-right', name: 'Show in right sidebar', icon: 'file-diff', callback: () => void this.openView({ right: true }) });
    this.registerEvent((this.app.workspace as any).on('work-queue:changed', () => {
      for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof ChangesView) leaf.view.ticketsChanged();
    }));
  }

  root(): string {
    const { adapter } = this.app.vault;
    return adapter instanceof FileSystemAdapter ? adapter.getBasePath() : (adapter as any).basePath ?? '';
  }

  tickets() {
    return readTickets((id) => (this.app as any).plugins?.getPlugin?.(id));
  }

  /** Shows the changes of the copy in the folder `path`. The Worktrees plugin calls this too. */
  async showCopy(path: string): Promise<void> {
    await this.openView({ copy: path });
  }

  private async openView({ right = false, copy }: { right?: boolean; copy?: string } = {}): Promise<void> {
    const { workspace } = this.app;
    const existing = workspace.getLeavesOfType(VIEW_TYPE).find((l) => !right || l.getRoot() === workspace.rightSplit);
    const leaf = existing ?? (right ? workspace.getRightLeaf(false) : workspace.getLeaf('tab'));
    if (!leaf) return;
    if (!existing || copy) await leaf.setViewState({ type: VIEW_TYPE, active: true, state: copy ? { copy } : {} });
    await workspace.revealLeaf(leaf);
  }
}
