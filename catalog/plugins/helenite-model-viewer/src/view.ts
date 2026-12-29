// The viewer's tab. One file per tab state, so each file is a step of the tab's Back and Forward.
import { FileView, TFile, setTooltip, type Menu, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { readModel } from './load';
import { LARGE, facts, formatSize, isModel, step, viewable, type Shape } from './model';
import { Stage } from './stage';

export const VIEW_TYPE_MODEL = 'helenite-model-viewer';

/** A file that is being rewritten changes several times in a row: it is read once it is quiet. */
const QUIET = 200;

export class ModelView extends FileView {
  private stage: Stage | null = null;
  private shape: Shape | undefined;
  /** The size of the file the model on screen was read from. */
  private bytes = 0;
  private edges = false;
  private actions: HTMLElement[] = [];
  private stageEl!: HTMLElement;
  private noteEl!: HTMLElement;
  private infoEl!: HTMLElement;
  /** Counts the reads, so a slow one does not draw over a newer one. */
  private reads = 0;
  private again = 0;
  /** The large file the user said to draw. */
  private accepted: TFile | null = null;

  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
    this.allowNoFile = false;
  }

  getViewType() { return VIEW_TYPE_MODEL; }
  getIcon() { return 'box'; }
  getDisplayText() { return this.file?.basename ?? '3D model'; }
  canAcceptExtension(extension: string) { return isModel(extension); }

  async onOpen() {
    this.build();
    // Arrow keys step through the folder while this tab is the active one and nothing else wants them.
    this.registerDomEvent(document, 'keydown', (e) => this.onKey(e));
    this.registerEvent(this.app.vault.on('modify', (f) => f === this.file && this.later()));
    this.registerEvent(this.app.vault.on('create', () => this.drawAround()));
    this.registerEvent(this.app.vault.on('delete', () => this.drawAround()));
    this.registerEvent(this.app.workspace.on('css-change', () => this.stage?.paint()));
  }

  async onClose() {
    this.clear();
  }

  async onLoadFile(_file: TFile) {
    this.build();
    this.clear();
    this.drawAround();
    await this.read();
  }

  async onUnloadFile(_file: TFile) {
    this.clear();
  }

  async onRename(file: TFile) {
    await super.onRename(file);
    this.drawAround();
  }

  onPaneMenu(menu: Menu, source: string): void {
    if (this.file) {
      menu.addItem((item) => item.setSection('open').setTitle('Open in default app').setIcon('arrow-up-right').onClick(() => this.openOutside()));
    }
    super.onPaneMenu(menu, source);
  }

  private build() {
    if (this.stageEl) return;
    this.contentEl.addClass('model-viewer');
    const body = this.contentEl.createDiv({ cls: 'model-viewer-body' });
    this.stageEl = body.createDiv({ cls: 'model-viewer-stage' });
    this.noteEl = body.createDiv({ cls: 'model-viewer-note' });
    this.infoEl = this.contentEl.createDiv({ cls: 'model-viewer-info' });
  }

  /** Lets go of the model and its graphics memory. */
  private clear() {
    window.clearTimeout(this.again);
    this.reads++;
    this.stage?.destroy();
    this.stage = null;
    this.shape = undefined;
    this.noteEl?.empty();
  }

  private later() {
    window.clearTimeout(this.again);
    this.again = window.setTimeout(() => void this.read(), QUIET);
  }

  private async read() {
    const file = this.file;
    if (!file) return;
    const id = ++this.reads;
    const current = () => id === this.reads && this.file === file;
    this.drawInfo();
    if (file.stat.size > LARGE && this.accepted !== file) return this.ask(file);
    if (!this.stage) {
      this.noteEl.empty();
      ui.loadingState(this.noteEl, 'Reading the model');
    }
    try {
      const data = await this.app.vault.readBinary(file);
      if (!current()) return;
      const model = readModel(data, file.extension, () => this.stage?.render());
      this.noteEl.empty();
      if (!this.stage) {
        this.stage = new Stage(this.stageEl, file.name, () => this.broken());
        this.stage.showEdges(this.edges);
      }
      this.stage.show(model);
      this.shape = model;
      this.bytes = data.byteLength;
    } catch (e) {
      // Half written: the last good model stays, and the next change reads the file again.
      if (!current() || this.shape) return;
      console.debug('3D model viewer:', file.path, e);
      this.broken();
    }
    this.drawInfo();
  }

  private ask(file: TFile) {
    this.stage?.destroy();
    this.stage = null;
    this.shape = undefined;
    this.noteEl.empty();
    const box = this.noteEl.createDiv({ cls: 'model-viewer-message' });
    ui.emptyState(box, `This model is ${formatSize(file.stat.size)}. Drawing it can take a while.`);
    ui.button(box, {
      text: 'Draw it',
      icon: 'play',
      onClick: () => {
        this.accepted = file;
        void this.read();
      },
    });
  }

  private broken() {
    this.stage?.destroy();
    this.stage = null;
    this.shape = undefined;
    this.noteEl.empty();
    const box = this.noteEl.createDiv({ cls: 'model-viewer-message' });
    ui.emptyState(box, 'Helenite cannot show this file');
    ui.button(box, { text: 'Open in default app', icon: 'arrow-up-right', onClick: () => this.openOutside() });
    this.drawInfo();
  }

  private openOutside() {
    // Obsidian keeps this one out of its typings.
    if (this.file) (this.app as unknown as { openWithDefaultApp(path: string): void }).openWithDefaultApp(this.file.path);
  }

  private siblings(): TFile[] {
    return viewable((this.file?.parent?.children ?? []) as TFile[]);
  }

  private go(by: number) {
    const list = this.siblings();
    const at = this.file ? list.indexOf(this.file) : -1;
    if (at < 0 || list.length < 2) return;
    void this.leaf.openFile(list[step(at, by, list.length)]!);
  }

  private onKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    if (this.app.workspace.activeLeaf !== this.leaf) return;
    const t = e.target as HTMLElement | null;
    // Not from another pane, a dialog or a text box.
    if (t && t !== document.body && !this.containerEl.contains(t)) return;
    if (t?.closest('input, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
    this.go(e.key === 'ArrowLeft' ? -1 : 1);
  }

  /** The header's actions and the facts line. */
  private drawAround() {
    this.drawActions();
    this.drawInfo();
  }

  /** Added last first: each one goes in front of the one before it. */
  private drawActions() {
    for (const el of this.actions) el.remove();
    this.actions = [this.addAction('scan', 'Reset the view', () => this.stage?.reset())];
    const edges = this.addAction('grid-3x3', 'Show edges', () => {
      this.edges = !this.edges;
      this.stage?.showEdges(this.edges);
      mark();
    });
    const mark = () => {
      edges.toggleClass('is-active', this.edges);
      edges.setAttribute('aria-pressed', String(this.edges));
    };
    mark();
    this.actions.push(edges);
    if (this.siblings().length > 1) {
      this.actions.push(this.addAction('chevron-right', 'Next in folder', () => this.go(1)));
      this.actions.push(this.addAction('chevron-left', 'Previous in folder', () => this.go(-1)));
    }
  }

  private drawInfo() {
    if (!this.infoEl) return;
    this.infoEl.empty();
    const file = this.file;
    if (!file) return;
    const list = this.siblings();
    for (const fact of facts({ extension: file.extension, shape: this.shape, bytes: this.shape ? this.bytes : file.stat.size, index: list.indexOf(file), count: list.length })) {
      const span = this.infoEl.createSpan({ text: fact.text, cls: fact.wide ? 'is-wide' : '' });
      if (fact.hint) setTooltip(span, fact.hint);
    }
  }
}
