// The tab of one code or text file. The file is the tab's state, so each file is a step of Back and Forward.
import { FileView, type Menu, type TFile, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { contentsOf, EXTENSIONS, lineNumber, MESSAGES, tooLarge } from './files';
import { Source, type Place } from './source';

export const VIEW_TYPE_CODE = 'code-files';

/** What the tab keeps beside the file: where the reader was, and the line a link marked. */
interface Kept {
  line?: number;
  place?: Place;
  marked?: number | null;
  focus?: boolean;
}

export class CodeView extends FileView {
  private source: Source | null = null;
  private body!: HTMLElement;
  private reads = 0;

  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
    this.allowNoFile = false;
  }

  getViewType() { return VIEW_TYPE_CODE; }
  getIcon() { return 'file-code'; }
  getDisplayText() { return this.file?.name ?? 'File'; }
  canAcceptExtension(extension: string) { return EXTENSIONS.includes(extension.toLowerCase()); }

  async onOpen() {
    this.build();
    this.addAction('external-link', 'Open in default app', () => this.openOutside());
    this.registerEvent(this.app.vault.on('modify', (f) => f === this.file && void this.read()));
    // Cmd+F before anything in the file was clicked.
    this.registerDomEvent(this.containerEl.ownerDocument, 'keydown', (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'f') return;
      if (e.defaultPrevented || this.app.workspace.activeLeaf !== this.leaf || !this.source) return;
      // Not from another pane or a dialog.
      const t = e.target as HTMLElement | null;
      if (t && t !== t.ownerDocument.body && !this.containerEl.contains(t)) return;
      e.preventDefault();
      this.source.find();
    });
  }

  async onClose() {
    this.drop();
  }

  async onLoadFile(_file: TFile) {
    this.build();
    this.drop();
    await this.read();
  }

  async onUnloadFile(_file: TFile) {
    this.drop();
  }

  async onRename(file: TFile) {
    await super.onRename(file);
    this.drop();
    await this.read();
  }

  onPaneMenu(menu: Menu, source: string): void {
    if (this.file) {
      menu.addItem((item) => item.setSection('open').setTitle('Open in default app').setIcon('external-link').onClick(() => this.openOutside()));
    }
    super.onPaneMenu(menu, source);
  }

  getEphemeralState(): Record<string, unknown> {
    return this.source ? { place: this.source.place, marked: this.source.markedLine } : {};
  }

  setEphemeralState(state: unknown): void {
    const kept = (state ?? {}) as Kept;
    const source = this.source;
    if (!source) return;
    const lines = source.view.state.doc.lines;
    const line = lineNumber(kept.line, lines);
    if (line) source.goTo(line);
    else if (kept.place !== undefined) {
      if (kept.marked) source.goTo(Math.min(kept.marked, lines));
      source.place = kept.place;
    }
    if (kept.focus) source.focus();
  }

  private build() {
    if (this.body) return;
    this.contentEl.addClass('code-files');
    this.body = this.contentEl.createDiv({ cls: 'code-files-body' });
  }

  private openOutside() {
    // Obsidian keeps this one out of its typings.
    if (this.file) (this.app as unknown as { openWithDefaultApp(path: string): void }).openWithDefaultApp(this.file.path);
  }

  private drop() {
    this.reads++;
    this.source?.destroy();
    this.source = null;
    this.body?.empty();
  }

  /** Reads the file and draws it, or changes the drawn text in place. Only the newest read is used. */
  private async read() {
    const file = this.file;
    if (!file) return;
    const mine = ++this.reads;
    let contents: ReturnType<typeof contentsOf> | { kind: 'unreadable' };
    try {
      // The size first: a large file is never read.
      contents = tooLarge(file.stat.size) ? { kind: 'large' } : contentsOf(await this.app.vault.readBinary(file));
    } catch (e) {
      console.error(e);
      contents = { kind: 'unreadable' };
    }
    if (mine !== this.reads || file !== this.file) return;
    if (contents.kind === 'text') {
      if (this.source) return this.source.setText(contents.text);
      this.body.empty();
      this.source = new Source(this.body, contents.text, file.name, file.extension);
      return;
    }
    this.source?.destroy();
    this.source = null;
    this.body.empty();
    ui.emptyState(this.body, MESSAGES[contents.kind], { variant: 'pane' });
  }
}
