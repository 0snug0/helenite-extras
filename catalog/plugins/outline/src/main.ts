// Outline: the headings of the note you are in, in a side pane.
import { MarkdownView, Plugin, TFile, debounce, type WorkspaceLeaf } from 'obsidian';
import { entries, type Entry } from './headings';
import { atTop, watch } from './place';
import { OutlineView, VIEW_TYPE, type OutlineHost } from './view';

export default class OutlinePlugin extends Plugin implements OutlineHost {
  private file: TFile | null = null;
  /** The tab the note was last seen in. */
  private note: MarkdownView | null = null;
  private stop: (() => void) | null = null;
  private headings: Entry[] = [];
  private at = -1;
  /** A clicked heading stays marked until the reader moves the note: a click puts it mid-pane, not at the top. */
  private pinned = false;

  async onload(): Promise<void> {
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new OutlineView(leaf, this));
    this.addCommand({ id: 'open', name: 'Show', icon: 'list-tree', callback: () => void this.openView() });
    const { workspace, metadataCache, vault } = this.app;
    const later = debounce(() => this.refresh(), 100, false);
    this.register(() => later.cancel());
    this.register(() => this.unwatch());
    this.registerEvent(workspace.on('file-open', () => this.follow()));
    this.registerEvent(workspace.on('active-leaf-change', () => this.follow()));
    // A switch between reading and editing is a layout change.
    this.registerEvent(
      workspace.on('layout-change', () => {
        this.pinned = false;
        this.follow();
        later();
      }),
    );
    this.registerEvent(metadataCache.on('changed', later));
    this.registerEvent(metadataCache.on('resolved', later));
    this.registerEvent(vault.on('rename', later));
    this.registerEvent(
      vault.on('delete', (f) => {
        if (f !== this.file) return;
        this.file = null;
        this.unwatch();
        later();
      }),
    );
    workspace.onLayoutReady(() => this.follow());
  }

  /** Takes up the note in front. A tab without one leaves the last one in place. */
  private follow(): void {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView) ?? this.app.workspace.getMostRecentLeaf()?.view;
    if (!(view instanceof MarkdownView) || !view.file) return;
    if (view === this.note && view.file === this.file) return;
    this.unwatch();
    this.note = view;
    this.file = view.file;
    this.pinned = false;
    this.at = -1;
    this.stop = watch(
      view,
      () => this.moved(),
      () => (this.pinned = false),
    );
    this.refresh();
  }

  private unwatch(): void {
    this.stop?.();
    this.stop = null;
    this.note = null;
  }

  /** The followed tab, while it still shows the followed note. */
  private shown(): MarkdownView | null {
    const { note } = this;
    return note && note.file === this.file && note.contentEl.isConnected ? note : null;
  }

  private views(): OutlineView[] {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).flatMap((l) => (l.view instanceof OutlineView ? [l.view] : []));
  }

  list(): readonly Entry[] | null {
    return this.file && this.headings;
  }

  active(): number {
    return this.at;
  }

  private read(): void {
    this.headings = this.file ? entries(this.app.metadataCache.getFileCache(this.file)?.headings ?? []) : [];
    if (this.at >= this.headings.length) this.at = -1;
  }

  private top(): void {
    const view = this.shown();
    if (!view || this.pinned) return;
    const at = atTop(view, this.headings);
    if (at !== null) this.at = at;
  }

  private moved(): void {
    const views = this.views();
    if (!views.length) return;
    this.top();
    for (const view of views) view.mark();
  }

  refresh(): void {
    const views = this.views();
    if (!views.length) return;
    this.read();
    this.top();
    for (const view of views) view.draw();
  }

  go(id: string): void {
    const at = Number(id);
    const entry = this.headings[at];
    const file = this.file;
    if (!entry || !file) return;
    const view = this.shown();
    this.at = at;
    this.pinned = true;
    for (const pane of this.views()) pane.mark();
    if (view) {
      this.app.workspace.revealLeaf(view.leaf);
      view.setEphemeralState({ line: entry.line });
    } else void this.app.workspace.getLeaf(false).openFile(file, { eState: { line: entry.line } });
  }

  async openView(): Promise<void> {
    await this.app.workspace.ensureSideLeaf(VIEW_TYPE, 'right', { active: true, reveal: true });
    this.follow();
    this.refresh();
  }
}
