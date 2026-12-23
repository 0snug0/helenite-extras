// Linked from: which tickets, notes and agent sessions point at the note you have open.
import { Keymap, Plugin, TFile, debounce, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { collect, type Found } from './collect';
import type { Place } from './links';
import { openTicket } from './queue';
import { LinkedFromView, VIEW_TYPE, type LinkedHost } from './view';

/** How many sessions are listed before "older". */
const PAGE = 50;

export default class LinkedFromPlugin extends Plugin implements LinkedHost {
  private file: TFile | null = null;
  private data: Found | null = null;
  private limit = PAGE;
  private drawn = '';
  private reading = 0;

  async onload(): Promise<void> {
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new LinkedFromView(leaf, this));
    this.addCommand({ id: 'open', name: 'Show', icon: 'link-2', callback: () => void this.openView() });
    const { workspace, metadataCache, vault } = this.app;
    const later = debounce(() => this.refresh(), 400, false);
    this.register(() => later.cancel());
    this.registerEvent(workspace.on('file-open', (file) => this.follow(file)));
    this.registerEvent(workspace.on('active-leaf-change', (leaf) => this.follow((leaf?.view as { file?: unknown } | undefined)?.file)));
    this.registerEvent((workspace as any).on('work-queue:changed', later));
    // A plugin turned on or off says nothing; a layout change is when the queue's group is looked at again.
    this.registerEvent(workspace.on('layout-change', later));
    this.registerEvent(metadataCache.on('changed', later));
    this.registerEvent(metadataCache.on('resolved', later));
    this.registerEvent(vault.on('rename', later));
    this.registerEvent(
      vault.on('delete', (f) => {
        if (f === this.file) this.file = null;
        later();
      }),
    );
    workspace.onLayoutReady(() => {
      this.follow(workspace.getActiveFile());
      this.refresh();
    });
  }

  /** A tab without a note leaves the last one in place. */
  private follow(file: unknown): void {
    if (!(file instanceof TFile) || file.extension !== 'md' || file === this.file) return;
    this.file = file;
    this.data = null;
    this.limit = PAGE;
    this.refresh();
  }

  note(): { path: string; name: string } | null {
    return this.file && { path: this.file.path, name: this.file.basename };
  }

  found(): Found | null {
    return this.data;
  }

  private views(): LinkedFromView[] {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).flatMap((l) => (l.view instanceof LinkedFromView ? [l.view] : []));
  }

  /** Reads again and redraws when what shows has changed. Nothing is read while no pane is open. */
  refresh(): void {
    if (!this.views().length) {
      this.drawn = '';
      return;
    }
    const file = this.file;
    const reading = ++this.reading;
    const draw = (data: Found | null) => {
      // A newer reading has started: this one is out of date.
      if (reading !== this.reading) return;
      this.data = data;
      const now = JSON.stringify([file?.path, data]);
      const views = this.views();
      if (now === this.drawn && views.every((v) => v.contentEl.childElementCount)) return;
      this.drawn = now;
      for (const view of views) view.draw();
    };
    if (!file) return draw(null);
    collect(this.app, file, this.limit).then(draw, (e: unknown) => console.error('[linked-from] could not read the links', e));
  }

  showMore(): void {
    this.limit += PAGE;
    this.refresh();
  }

  async openTicket(id: string): Promise<void> {
    if (!(await openTicket((p) => (this.app as any).plugins?.getPlugin?.(p), id))) ui.notice(`Could not open ${id} in the work queue.`, { kind: 'error' });
  }

  async openAt(path: string, at: Place, e: MouseEvent): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) return;
    const leaf = this.app.workspace.getLeaf(Keymap.isModEvent(e));
    await leaf.openFile(file, at ? { eState: { line: at.line } } : undefined);
  }

  async openView(): Promise<void> {
    await this.app.workspace.ensureSideLeaf(VIEW_TYPE, 'right', { active: true, reveal: true });
    this.refresh();
  }
}
