// Search: a pane that finds words inside notes. It registers the view type `search`, which Helenite's address bar opens and
// hands its words to, and the command `global-search:open`, which already has Cmd+Shift+F.
import { Plugin, type TFile, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { Conversations, nodeFiles, projectFolders } from './conversations';
import type { Message } from './transcript';
import { SearchView, VIEW_TYPE, type SearchHost } from './view';

const COMMAND = 'global-search:open';
/** The work queue board has its own command on the same key. */
const QUEUE_BOARD = 'work-queue';
/** Profiles of session notes that only record something: there is no session to resume (Helenite's agent-bridge, session-options.ts). */
const RECORD_ONLY = ['local-model', 'harness-draft', 'claude-sdk', 'acp-generic', 'lite'];
/** Sessions that ran elsewhere come back in ways of their own, from the Sessions list. */
const ELSEWHERE = ['cloud', 'phone'];

export default class SearchPlugin extends Plugin implements SearchHost {
  /** Agent sessions are searched too. Remembered. */
  sessions = false;
  private conversations = new Conversations(nodeFiles(), () => projectFolders(this.accountDirs()));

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

  /** Helenite's Terminal plugin. Not a documented API, so each use checks that what it needs is there. */
  private terminal(): any {
    return (this.app as any).plugins?.getPlugin?.('core-terminal');
  }

  private accountDirs(): string[] {
    const accounts: unknown = this.terminal()?.launcher?.accounts;
    return Array.isArray(accounts) ? accounts.map((a) => a?.dir).filter((d): d is string => typeof d === 'string' && d.startsWith('/')) : [];
  }

  private properties(note: TFile): Record<string, unknown> {
    return this.app.metadataCache.getFileCache(note)?.frontmatter ?? {};
  }

  hasConversation(note: TFile): boolean {
    return typeof this.properties(note).transcript_path === 'string';
  }

  conversation(note: TFile, signal: AbortSignal): Promise<Message[]> {
    return this.conversations.read(this.properties(note).transcript_path, signal);
  }

  resumer(note: TFile): (() => void) | null {
    const { session_id: id, profile, origin } = this.properties(note);
    if (typeof id !== 'string' || !id || RECORD_ONLY.includes(String(profile)) || ELSEWHERE.includes(String(origin))) return null;
    if (typeof this.terminal()?.resumeSession !== 'function') return null;
    return () => {
      Promise.resolve(this.terminal()?.resumeSession?.(id, { notePath: note.path })).catch((e: unknown) => {
        ui.notice(`Could not resume the session: ${e instanceof Error ? e.message : String(e)}`, { kind: 'error' });
      });
    };
  }

  async setSessions(on: boolean): Promise<void> {
    this.sessions = on;
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof SearchView) leaf.view.refresh();
    await this.saveData({ sessions: on });
  }
}
