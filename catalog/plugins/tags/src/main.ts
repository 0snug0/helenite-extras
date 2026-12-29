// Tags: a pane with your tags and their notes, tags you can click, and suggestions as you type `#`.
import { Keymap, Plugin, TFile, debounce, type WorkspaceLeaf } from 'obsidian';
import { editorClicks, renderedClick } from './clicks';
import { buildIndex, type TagIndex, type TaggedNote } from './index';
import { lineText } from './line';
import { TagSuggest } from './suggest';
import type { Sort } from './tree';
import { TagsView, VIEW_TYPE, type TagsHost } from './view';

export default class TagsPlugin extends Plugin implements TagsHost {
  private cached: TagIndex | null = null;
  private order: Sort = 'count';

  async onload(): Promise<void> {
    this.order = ((await this.loadData()) as { sort?: Sort } | null)?.sort === 'name' ? 'name' : 'count';
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new TagsView(leaf, this));
    this.addCommand({ id: 'show', name: 'Show', icon: 'tags', callback: () => void this.openPane() });
    this.registerEditorSuggest(new TagSuggest(this.app, () => this.index()));

    const show = (tag: string) => void this.showTag(tag);
    this.registerEditorExtension(editorClicks(show));
    const click = renderedClick(show);
    this.registerDomEvent(document, 'click', click);
    this.registerEvent(this.app.workspace.on('window-open', (_w, win) => this.registerDomEvent(win.document, 'click', click)));

    const redraw = debounce(() => this.redraw(), 400, false);
    this.register(() => redraw.cancel());
    const stale = () => {
      this.cached = null;
      redraw();
    };
    const { metadataCache, vault, workspace } = this.app;
    this.registerEvent(metadataCache.on('changed', stale));
    this.registerEvent(metadataCache.on('deleted', stale));
    this.registerEvent(metadataCache.on('resolved', stale));
    this.registerEvent(vault.on('rename', stale));
    this.registerEvent(vault.on('delete', stale));
    workspace.onLayoutReady(stale);
  }

  index(): TagIndex {
    return (this.cached ??= buildIndex(
      this.app.vault.getMarkdownFiles().map((f) => ({ path: f.path, name: f.basename, mtime: f.stat.mtime, cache: this.app.metadataCache.getFileCache(f) })),
    ));
  }

  sort(): Sort {
    return this.order;
  }

  toggleSort(): void {
    this.order = this.order === 'count' ? 'name' : 'count';
    void this.saveData({ sort: this.order });
    this.redraw();
  }

  private redraw(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof TagsView) void leaf.view.draw();
  }

  async lines(notes: readonly TaggedNote[]): Promise<string[]> {
    return Promise.all(
      notes.map(async (note) => {
        const file = this.app.vault.getAbstractFileByPath(note.path);
        if (!(file instanceof TFile) || !note.lines.length) return '';
        const text = await this.app.vault.cachedRead(file).catch(() => '');
        return lineText(text.split('\n')[note.lines[0]!] ?? '');
      }),
    );
  }

  async openNote(note: TaggedNote, e: MouseEvent): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(note.path);
    if (!(file instanceof TFile)) return;
    const leaf = this.app.workspace.getLeaf(Keymap.isModEvent(e));
    // A tag in the properties opens the note at its top.
    // `line` would scroll past the title and the properties, so a note without one is scrolled to its top.
    const line = note.lines[0];
    await leaf.openFile(file, { eState: line === undefined ? { scroll: 0 } : { line } });
  }

  private async openPane(): Promise<WorkspaceLeaf | null> {
    return this.app.workspace.ensureSideLeaf(VIEW_TYPE, 'right', { active: true, reveal: true });
  }

  /** Opens the pane at a tag. */
  async showTag(tag: string): Promise<void> {
    const leaf = await this.openPane();
    if (!(leaf?.view instanceof TagsView)) return;
    await leaf.setViewState({ type: VIEW_TYPE, state: { tag: tag.replace(/^#/, '').toLowerCase() }, active: true });
    if (leaf.view instanceof TagsView) await leaf.view.showOpen();
  }
}
