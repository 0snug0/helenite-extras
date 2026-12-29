// Spaces: a sidebar pane with several lists side by side, one for each thing you are busy with.
import { debounce, Keymap, Menu, Plugin, TFile, TFolder, type PaneType, type TAbstractFile, type WorkspaceLeaf } from 'obsidian';
import { ui, type MenuItemSpec } from 'helenite';
import { addToBase, basePage } from './base';
import { askSpace, type Sources } from './dialog';
import { broken, type Item, type Page } from './page';
import { openTicket, readQueue } from './queue';
import { SpacesSettingTab } from './settings';
import { addSpace, editSpace, followRename, moveSpace, newId, readSaved, removeSpace, stepFrom, toggleFolder, type Saved, type Space } from './spaces';
import { ticketsPage } from './tickets';
import { isShown, treePage, type Node, type TreeHost } from './tree';
import { SpacesView, VIEW_TYPE, type SpacesHost } from './view';

const nodeOf = (f: TAbstractFile): Node =>
  f instanceof TFile
    ? { path: f.path, name: f.name, basename: f.basename, extension: f.extension }
    // Read when it is asked for: a closed folder's own files are not.
    : { path: f.path, name: f.name, get children() { return f instanceof TFolder ? f.children.map(nodeOf) : []; } };

export default class SpacesPlugin extends Plugin implements SpacesHost {
  private saved: Saved = readSaved(null);
  private goTo = '';
  private goIds: string[] = [];
  private writes: Promise<unknown> = Promise.resolve();

  async onload(): Promise<void> {
    this.saved = readSaved(await this.loadData());
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new SpacesView(leaf, this));
    this.addSettingTab(new SpacesSettingTab(this.app, this, this));
    this.addCommand({ id: 'show', name: 'Show spaces', icon: 'layers', callback: () => void this.show() });
    this.addCommand({ id: 'next', name: 'Next space', icon: 'arrow-right', callback: () => void this.step(1) });
    this.addCommand({ id: 'previous', name: 'Previous space', icon: 'arrow-left', callback: () => void this.step(-1) });
    this.syncCommands();
    this.follow();
    this.app.workspace.onLayoutReady(() => {
      this.draw();
      if (this.saved.shown) return;
      // Once for each project. After that a closed pane stays closed.
      this.save({ ...this.saved, shown: true });
      if (!this.leaf()) void this.app.workspace.getLeftLeaf(false)?.setViewState({ type: VIEW_TYPE });
    });
  }

  private follow(): void {
    const { workspace, vault, metadataCache } = this.app;
    const later = debounce(() => this.draw(), 100);
    this.register(() => later.cancel());
    this.registerEvent(vault.on('create', later));
    this.registerEvent(vault.on('delete', later));
    this.registerEvent(vault.on('modify', later));
    this.registerEvent(vault.on('rename', (file, old) => {
      const next = followRename(this.saved, old, file.path);
      if (next !== this.saved) this.save(next);
      later();
    }));
    this.registerEvent(metadataCache.on('changed', later));
    this.registerEvent(metadataCache.on('resolved', later));
    this.registerEvent((workspace as any).on('work-queue:changed', later));
    const mark = (): void => this.views().forEach((v) => v.markActive(this.activePath()));
    this.registerEvent(workspace.on('file-open', mark));
    this.registerEvent(workspace.on('active-leaf-change', mark));
    // The queue turned on or off, and the Files pane's own setting, say nothing.
    this.registerInterval(window.setInterval(() => this.draw(), 5000));
  }

  // --- the pane ---

  private leaf(): WorkspaceLeaf | undefined {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
  }

  private views(): SpacesView[] {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).flatMap((l) => (l.view instanceof SpacesView ? [l.view] : []));
  }

  private draw(): void {
    for (const view of this.views()) view.draw();
  }

  private async show(): Promise<SpacesView | null> {
    let leaf = this.leaf();
    if (!leaf) {
      leaf = this.app.workspace.getLeftLeaf(false) ?? undefined;
      await leaf?.setViewState({ type: VIEW_TYPE });
    }
    if (!leaf) return null;
    await this.app.workspace.revealLeaf(leaf);
    return leaf.view instanceof SpacesView ? leaf.view : null;
  }

  private async goToSpace(id: string): Promise<void> {
    (await this.show())?.go(id);
  }

  private async step(by: number): Promise<void> {
    const view = await this.show();
    const id = stepFrom(this.saved.spaces, view?.current(), by);
    if (id) view?.go(id);
  }

  // --- the spaces ---

  spaces(): readonly Space[] {
    return this.saved.spaces;
  }

  private save(next: Saved): void {
    this.saved = next;
    this.writes = this.writes.then(() => this.saveData(next)).catch((e: unknown) => {
      console.error('[spaces] could not save', e);
      ui.notice('Your spaces could not be saved.', { kind: 'error' });
    });
    this.syncCommands();
    this.draw();
  }

  /** One Go to command for each space, in their order. A hotkey stays with its space: the id does not change. */
  private syncCommands(): void {
    const now = JSON.stringify(this.saved.spaces.map((s) => [s.id, s.name, s.icon]));
    if (now === this.goTo) return;
    this.goTo = now;
    for (const id of this.goIds) this.removeCommand(id);
    this.goIds = this.saved.spaces.map((s) => {
      const id = `go-${s.id}`;
      this.addCommand({ id, name: `Go to ${s.name}`, icon: s.icon, callback: () => void this.goToSpace(s.id) });
      return id;
    });
  }

  private sources(): Sources {
    const { vault } = this.app;
    const host = this.treeHost();
    const byName = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true });
    const all = vault.getAllLoadedFiles();
    return {
      folders: all.filter((f): f is TFolder => f instanceof TFolder && !f.isRoot() && isShown(nodeOf(f), host)).map((f) => f.path).sort(byName),
      bases: all.filter((f): f is TFile => f instanceof TFile && f.extension === 'base').map((f) => f.path).sort(byName),
    };
  }

  async create(): Promise<void> {
    const draft = await askSpace(this.app, this.sources());
    if (!draft) return;
    const space: Space = { ...draft, id: newId(this.saved.spaces) };
    this.save(addSpace(this.saved, space));
    this.views()[0]?.go(space.id);
  }

  async edit(space: Space): Promise<void> {
    const draft = await askSpace(this.app, this.sources(), space);
    if (draft) this.save(editSpace(this.saved, space.id, draft));
  }

  move(space: Space, by: number): void {
    this.save(moveSpace(this.saved, space.id, by));
  }

  async remove(space: Space): Promise<void> {
    await ui.confirm(this.app, {
      title: 'Delete space',
      message: `Delete the space “${space.name}”? Nothing in it is deleted.`,
      action: 'Delete',
      danger: true,
      onConfirm: () => this.save(removeSpace(this.saved, space.id)),
    });
  }

  spaceMenu(space: Space): MenuItemSpec[] {
    const at = this.saved.spaces.findIndex((s) => s.id === space.id);
    return [
      { title: 'Edit', icon: 'pencil', onClick: () => this.edit(space) },
      { title: 'Move left', icon: 'arrow-left', disabled: at <= 0, onClick: () => this.move(space, -1) },
      { title: 'Move right', icon: 'arrow-right', disabled: at === this.saved.spaces.length - 1, onClick: () => this.move(space, 1) },
      'separator',
      { title: 'New space', icon: 'plus', onClick: () => this.create() },
      'separator',
      { title: 'Delete', icon: 'trash-2', danger: true, onClick: () => this.remove(space) },
    ];
  }

  // --- what a space shows ---

  private plugin = (id: string): unknown => (this.app as any).plugins?.getPlugin?.(id);

  private treeHost(): TreeHost {
    const { vault, metadataCache } = this.app;
    return {
      exists: (path) => !!vault.getAbstractFileByPath(path),
      frontmatter: (path) => metadataCache.getCache(path)?.frontmatter,
      showQuestions: (this.plugin('core-file-explorer') as { showQuestionFiles?: boolean } | null)?.showQuestionFiles === true,
    };
  }

  page(space: Space, size: number): Page | Promise<Page> {
    if (space.kind === 'tickets') return ticketsPage(readQueue(this.plugin));
    if (space.kind === 'folder') {
      const folder = this.app.vault.getAbstractFileByPath(space.source);
      return folder instanceof TFolder ? treePage(nodeOf(folder), new Set(this.saved.open[space.id]), this.treeHost()) : broken(`The folder “${space.source}” is gone.`);
    }
    if (space.kind === 'base') {
      const file = this.app.vault.getAbstractFileByPath(space.source);
      if (!(file instanceof TFile)) return broken(`The base “${space.source}” is gone.`);
      return this.app.vault.cachedRead(file).then((source) => basePage(this.app, source, file.basename, size));
    }
    return broken('A newer version of Spaces made this space. Update the plugin to see it.');
  }

  activePath(): string | undefined {
    return this.app.workspace.getActiveFile()?.path;
  }

  pick(space: Space, item: Item, e: MouseEvent): void {
    if (item.type === 'folder') return this.save(toggleFolder(this.saved, space.id, item.key));
    if (item.type === 'ticket') return void this.openTicket(item.key);
    void this.openFile(item.key, e.button === 1 ? 'tab' : Keymap.isModEvent(e));
  }

  private async openTicket(id: string): Promise<void> {
    if (!(await openTicket(this.plugin, id))) ui.notice(`Could not open ${id} in the work queue.`, { kind: 'error' });
  }

  private async openFile(path: string, where: PaneType | boolean): Promise<void> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file instanceof TFile) await this.app.workspace.getLeaf(where).openFile(file, { active: true });
  }

  add(space: Space): void {
    const { vault } = this.app;
    const source = vault.getAbstractFileByPath(space.source);
    if (space.kind === 'folder' && source instanceof TFolder) void this.newNote(source);
    else if (space.kind === 'base' && source instanceof TFile) void this.making(async () => addToBase(this.app, await vault.cachedRead(source)));
  }

  private newNote(folder: TFolder): Promise<void> {
    return this.making(async () => (await this.app.fileManager.createNewMarkdownFile(folder, '')).path);
  }

  /** Makes a note and opens it, or says why not. */
  private async making(make: () => Promise<string>): Promise<void> {
    try {
      await this.openFile(await make(), false);
    } catch (e) {
      ui.notice(`The note could not be made. ${e instanceof Error ? e.message : String(e)}`, { kind: 'error' });
    }
  }

  itemMenu(item: Item, e: MouseEvent): void {
    const file = this.app.vault.getAbstractFileByPath(item.key);
    if (!file) return;
    // An Obsidian Menu, not ui.menu: the file-menu event hands it to other plugins to add their items.
    const menu = new Menu();
    if (file instanceof TFile) menu.addItem((i) => i.setTitle('Open in new tab').setIcon('file-plus').onClick(() => void this.openFile(file.path, 'tab')));
    const folder = file instanceof TFolder ? file : file.parent;
    if (folder) menu.addItem((i) => i.setTitle('New note').setIcon('square-pen').onClick(() => void this.newNote(folder)));
    this.app.workspace.trigger('file-menu', menu, file, 'spaces', this.leaf());
    menu.addSeparator();
    menu.addItem((i) => i.setTitle('Delete').setIcon('trash-2').setWarning(true).onClick(() => void (this.app.fileManager as any).promptForDeletion(file)));
    menu.showAtMouseEvent(e);
  }
}

