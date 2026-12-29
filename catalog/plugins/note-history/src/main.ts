// Note history: every change to a note, yours or from outside the editor, and a way back to before it.
import { join } from 'node:path';
import { Plugin, TFile, type WorkspaceLeaf } from 'obsidian';
import { ui, type DiffLine } from 'helenite';
import { History, type Listing } from './history';
import { VaultNotes, historyFolder, typedIn, viewsOf } from './notes';
import { accountDirs, openSession, openable, withTranscript } from './open';
import { MAX_SIZE, clock } from './rules';
import { Sessions, projectFolders } from './sessions';
import { HistoryStore, type Change, type Session } from './store';
import { HistoryView, VIEW_TYPE, type HistoryHost } from './view';

const PAGE = 50;
/** How long after a click on a box the vault's write of it is taken for yours. */
const TICK = 2000;
const DAY = 24 * 60 * 60_000;
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const isNote = (file: unknown): file is TFile => file instanceof TFile && file.extension === 'md';

export default class NoteHistoryPlugin extends Plugin implements HistoryHost {
  private history!: History;
  private file: TFile | null = null;
  private listing: Listing | null = null;
  private error = '';
  private limit = PAGE;
  /** The rows that are open, with their lines once read. */
  private open = new Map<string, DiffLine[] | string | null>();
  private readings = 0;
  private going = false;
  private tickedAt = 0;
  private stopped = false;

  async onload(): Promise<void> {
    const store = new HistoryStore(await historyFolder(this.app));
    const sessions = new Sessions(() => withTranscript(this.app), () => projectFolders(accountDirs(this.app)));
    const base = (this.app.vault.adapter as unknown as { getBasePath(): string }).getBasePath();
    this.history = new History(
      store,
      new VaultNotes(this.app),
      (path) => {
        if (path === this.file?.path) void this.refresh();
      },
      Date.now,
      undefined,
      (path, times) => sessions.who(join(base, path), times),
    );
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => new HistoryView(leaf, this));
    this.addCommand({ id: 'open', name: 'Show', icon: 'history', callback: () => void this.openView() });
    this.register(() => (this.stopped = true));
    const { workspace, vault } = this.app;
    this.watchTicks(document);
    this.registerEvent(workspace.on('window-open', (win) => this.watchTicks(win.doc)));
    this.registerEvent(workspace.on('file-open', (file) => this.follow(file)));
    this.registerEvent(workspace.on('active-leaf-change', (leaf) => this.follow((leaf?.view as { file?: unknown } | undefined)?.file)));
    this.registerEvent(
      workspace.on('file-menu', (menu, file) => {
        if (isNote(file)) menu.addItem((item) => item.setTitle('Note history').setIcon('history').setSection('note-history').onClick(() => void this.openFor(file)));
      }),
    );
    this.registerEvent(vault.on('modify', (file) => this.saw(file)));
    this.registerEvent(
      vault.on('rename', (file, from) => {
        if (!isNote(file)) return;
        void this.history.moved(from, file.path);
        // It may not have been a note before, or not one that was kept yet.
        void this.history.check(file.path, { mtime: file.stat.mtime, size: file.stat.size });
      }),
    );
    workspace.onLayoutReady(() => {
      // A vault tells of every file it finds while it opens; only what is made later is new.
      this.registerEvent(vault.on('create', (file) => this.saw(file)));
      this.follow(workspace.getActiveFile());
      void this.lookAtAll();
    });
    this.registerInterval(window.setInterval(() => void this.lookAtAll(), DAY));
  }

  /** Must read the views at once: `saving` is set only while the event is being told. */
  private saw(file: unknown): void {
    if (!isNote(file) || file.stat.size > MAX_SIZE) return;
    const views = viewsOf(this.app, file);
    void this.history.saw({
      path: file.path,
      stat: { mtime: file.stat.mtime, size: file.stat.size },
      text: this.app.vault.cachedRead(file),
      saving: views.some((v) => v.saving),
      ticked: Date.now() - this.tickedAt < TICK,
      typed: typedIn(views),
    });
  }

  private watchTicks(doc: Document): void {
    this.registerDomEvent(doc, 'click', (e) => {
      if ((e.target as Element | null)?.closest?.('.task-list-item-checkbox')) this.tickedAt = Date.now();
    }, { capture: true });
  }

  /** One copy of every note, those on screen first, a few at a time so nothing waits for it. */
  private async lookAtAll(): Promise<void> {
    const shown = new Set<TFile>();
    this.app.workspace.iterateAllLeaves((leaf) => {
      const file = (leaf.view as { file?: unknown }).file;
      if (isNote(file)) shown.add(file);
    });
    const files = [...shown, ...this.app.vault.getMarkdownFiles().filter((f) => !shown.has(f))];
    for (const [i, file] of files.entries()) {
      if (this.stopped) return;
      if (this.app.vault.getAbstractFileByPath(file.path) !== file) continue;
      await this.history.check(file.path, { mtime: file.stat.mtime, size: file.stat.size });
      if (i % 10 === 9) await new Promise((done) => window.setTimeout(done, 10));
    }
    await this.history.dropGone(this.app.vault.getMarkdownFiles().map((f) => f.path));
  }

  /** A tab without a note leaves the last one in place. */
  private follow(file: unknown): void {
    if (!isNote(file) || file === this.file) return;
    this.file = file;
    this.listing = null;
    this.error = '';
    this.limit = PAGE;
    this.open.clear();
    void this.refresh();
  }

  private views(): HistoryView[] {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).flatMap((l) => (l.view instanceof HistoryView ? [l.view] : []));
  }

  private draw(): void {
    for (const view of this.views()) view.draw();
  }

  /** Reads the note's list and its open rows again. Nothing is read while no pane is open. */
  async refresh(): Promise<void> {
    if (!this.views().length) return;
    const file = this.file;
    const reading = ++this.readings;
    if (!file) return this.draw();
    try {
      const listing = await this.history.list(file.path);
      const lines = new Map<string, DiffLine[] | string>();
      for (const c of listing.changes) if (this.open.has(c.id)) lines.set(c.id, await this.readLines(file.path, c.id));
      if (reading !== this.readings || file !== this.file) return;
      this.listing = listing;
      this.error = '';
      for (const id of [...this.open.keys()]) {
        if (lines.has(id)) this.open.set(id, lines.get(id)!);
        else if (!listing.changes.some((c) => c.id === id)) this.open.delete(id);
      }
    } catch (e) {
      if (reading !== this.readings) return;
      this.error = `The history could not be read: ${message(e)}`;
    }
    this.draw();
  }

  private readLines(path: string, id: string): Promise<DiffLine[] | string> {
    return this.history.lines(path, id).catch((e: unknown) => `These lines could not be read: ${message(e)}`);
  }

  state(): ReturnType<HistoryHost['state']> {
    return { note: !!this.file, listing: this.listing, error: this.error, limit: this.limit };
  }

  linesOf(id: string): DiffLine[] | string | null | undefined {
    return this.open.get(id);
  }

  async toggle(id: string, open: boolean): Promise<void> {
    if (!open) {
      this.open.delete(id);
      return this.draw();
    }
    const file = this.file;
    if (!file) return;
    this.open.set(id, null);
    const lines = await this.readLines(file.path, id);
    if (file !== this.file || !this.open.has(id)) return;
    this.open.set(id, lines);
    this.draw();
  }

  openable(): Set<string> {
    return openable(this.app);
  }

  async openSession(session: Session): Promise<void> {
    if (await openSession(this.app, session.id)) return;
    ui.notice(`${session.name} is no longer here`);
    this.draw();
  }

  showMore(): void {
    this.limit += PAGE;
    this.draw();
  }

  async goBack(change: Change): Promise<void> {
    const file = this.file;
    if (!file || this.going) return;
    this.going = true;
    try {
      const went = await this.history.goBack(file.path, change.id);
      ui.notice(went ? `${file.basename} is back to before ${clock(change.at)}` : `${file.basename} already reads as it did before ${clock(change.at)}`);
    } catch (e) {
      ui.notice(`Could not go back: ${message(e)}`, { kind: 'error' });
    } finally {
      this.going = false;
    }
  }

  /** The pane shows the note you are in, so a note picked in the file list is opened first. */
  private async openFor(file: TFile): Promise<void> {
    if (this.app.workspace.getActiveFile() !== file) await this.app.workspace.getLeaf(false).openFile(file);
    this.follow(file);
    await this.openView();
  }

  async openView(): Promise<void> {
    await this.app.workspace.ensureSideLeaf(VIEW_TYPE, 'right', { active: true, reveal: true });
    await this.refresh();
  }
}
