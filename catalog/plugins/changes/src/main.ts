// Changes: what an agent changed in a worktree, or what is not committed in the project, file by file.
import { FileSystemAdapter, Plugin, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { readTickets, replyTo } from '../../worktrees/src/queue';
import { CommentStore } from './comments';
import { ChangesView, VIEW_TYPE, type ViewHost } from './view';

export default class ChangesPlugin extends Plugin implements ViewHost {
  sending = new Set<string>();
  comments = new CommentStore(
    { load: () => this.loadData(), save: (data) => this.saveData(data) },
    (path) => this.commentsChanged(path),
    (e) => ui.notice(`Could not save your comments. ${e instanceof Error ? e.message : String(e)}`, { kind: 'error' }),
  );

  async onload(): Promise<void> {
    await this.comments.load().catch((e: unknown) => console.error('changes: could not read the comments', e));
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new ChangesView(leaf, this));
    this.addCommand({ id: 'open', name: 'Show', icon: 'file-diff', callback: () => void this.openView() });
    this.addCommand({ id: 'open-right', name: 'Show in right sidebar', icon: 'file-diff', callback: () => void this.openView({ right: true }) });
    this.registerEvent((this.app.workspace as any).on('work-queue:changed', () => {
      for (const view of this.views()) view.ticketsChanged();
    }));
  }

  private views(): ChangesView[] {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).map((l) => l.view).filter((v): v is ChangesView => v instanceof ChangesView);
  }

  commentsChanged(path: string): void {
    for (const view of this.views()) view.commentsChanged(path);
  }

  root(): string {
    const { adapter } = this.app.vault;
    return adapter instanceof FileSystemAdapter ? adapter.getBasePath() : (adapter as any).basePath ?? '';
  }

  private plugin = (id: string): unknown => (this.app as any).plugins?.getPlugin?.(id);

  tickets() {
    return readTickets(this.plugin);
  }

  canReply(): boolean {
    return !!replyTo(this.plugin);
  }

  async reply(id: string, text: string): Promise<string | null> {
    const reply = replyTo(this.plugin);
    if (!reply) throw new Error('The Work queue plugin is off.');
    return reply(id, text);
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
