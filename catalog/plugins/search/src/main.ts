// Search: a pane that finds words inside notes. It registers the view type `search`, which Helenite's address bar opens and
// hands its words to, and the command `global-search:open`, which already has Cmd+Shift+F.
import { Plugin, type WorkspaceLeaf } from 'obsidian';
import { SearchView, VIEW_TYPE, type SearchHost } from './view';

const COMMAND = 'global-search:open';
/** The work queue board has its own command on the same key. */
const QUEUE_BOARD = 'work-queue';

export default class SearchPlugin extends Plugin implements SearchHost {
  /** Agent sessions are searched too. Remembered. */
  sessions = false;

  async onload(): Promise<void> {
    const data = (await this.loadData()) as { sessions?: unknown } | null;
    this.sessions = data?.sessions === true;
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new SearchView(leaf, this));
    // Plugin.addCommand would put this plugin's id in front, and the hotkey and the address bar look for this exact id.
    const { commands } = this.app as any;
    commands.addCommand({
      id: COMMAND,
      name: 'Search: Search notes',
      icon: 'search',
      checkCallback: (checking: boolean) => {
        if (this.keyIsForBoard()) return false;
        if (!checking) void this.openSearch();
        return true;
      },
    });
    this.register(() => commands.removeCommand(COMMAND));
  }

  /** Cmd+Shift+F was pressed on the queue board, where it searches tickets. The command palette still opens this pane there. */
  private keyIsForBoard(): boolean {
    const key = (this.app as any).lastEvent;
    const pressed = key?.type === 'keydown' && key.key?.toLowerCase() === 'f' && key.shiftKey && (key.metaKey || key.ctrlKey);
    return !!pressed && (this.app.workspace as any).activeLeaf?.view?.getViewType() === QUEUE_BOARD;
  }

  /** Shows the pane where it already is, or in the left panel, with the cursor in the box. */
  async openSearch(): Promise<void> {
    const { workspace } = this.app;
    let leaf: WorkspaceLeaf | null = workspace.getLeavesOfType(VIEW_TYPE)[0] ?? workspace.getLeftLeaf(false);
    if (!leaf) return;
    if (leaf.view?.getViewType() !== VIEW_TYPE) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
    workspace.setActiveLeaf(leaf, { focus: true });
    if (leaf.view instanceof SearchView) leaf.view.focusBox();
  }

  async setSessions(on: boolean): Promise<void> {
    this.sessions = on;
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof SearchView) leaf.view.refresh();
    await this.saveData({ sessions: on });
  }
}
