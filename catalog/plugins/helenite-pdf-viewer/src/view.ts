// The viewer's tab. The page and the zoom are view state: they come back after a restart, and a link to a page is a
// step of the tab's Back and Forward. Scrolling is not.
import { FileView, TFile, setTooltip, type Menu, type ViewStateResult, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { FindBar } from './bar';
import { openPdf, type OpenPdf } from './engine';
import { Finder } from './find';
import { resolveLink, type LinkTarget } from './links';
import { Pages } from './pages';
import { START, facts, looksWhole, pageOfLink, placeOf, stateOf, type ViewPlace } from './place';
import { Texts } from './texts';

export const VIEW_TYPE_PDF = 'helenite-pdf-viewer';

/** A file that is being rewritten changes several times in a row: it is read once it is quiet. */
const QUIET = 200;
/** A file with no proper end is taken as it is when nothing more came for this long. */
const GIVE_UP = 2000;
/** The old pages stay on screen until the new ones are drawn, or this long. */
const SWAP = 1500;

interface Shown {
  pdf: OpenPdf;
  pages: Pages;
  finder: Finder;
  bytes: number;
}

export class PdfView extends FileView {
  private place: ViewPlace = START;
  private shown: Shown | null = null;
  private reading: AbortController | null = null;
  /** The tab was at the back when its file was to be read: it is read when the tab is shown. */
  private owed = false;
  private again = 0;
  private saving = 0;
  /** The last `setState` brought another file, so a link's page is where that file opens and not a step of its own. */
  private fresh = false;
  private bar: FindBar | null = null;
  private barEl!: HTMLElement;
  private bodyEl!: HTMLElement;
  private noteEl!: HTMLElement;
  private infoEl!: HTMLElement;

  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
    this.allowNoFile = false;
  }

  getViewType() { return VIEW_TYPE_PDF; }
  getIcon() { return 'file-text'; }
  getDisplayText() { return this.file?.basename ?? 'PDF'; }
  canAcceptExtension(extension: string) { return extension.toLowerCase() === 'pdf'; }

  async onOpen() {
    this.build();
    // Added last first: each one goes in front of the one before it. When narrow, all but Find move into More options.
    this.addAction('zoom-in', 'Zoom in', () => this.shown?.pages.step(1));
    this.addAction('zoom-out', 'Zoom out', () => this.shown?.pages.step(-1));
    this.addAction('search', 'Find in this PDF', () => this.openFind());
    this.registerDomEvent(this.containerEl, 'keydown', (e) => this.onKey(e));
    // Nothing has the focus right after the tab was opened from a list.
    this.registerDomEvent(document, 'keydown', (e) => {
      if (e.target === document.body && this.app.workspace.activeLeaf === this.leaf) this.onKey(e);
    });
    this.registerEvent(this.app.vault.on('modify', (f) => f === this.file && this.later(QUIET)));
    const resized = new ResizeObserver(() => {
      if (this.owed && this.contentEl.clientWidth) void this.read();
    });
    resized.observe(this.contentEl);
    this.register(() => resized.disconnect());
  }

  async onClose() {
    this.clear();
  }

  getState(): Record<string, unknown> {
    return { ...super.getState(), ...stateOf(this.shown?.pages.place ?? this.place) };
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const path = (state as { file?: unknown } | null)?.file;
    this.fresh = typeof path === 'string' && path !== this.file?.path;
    const place = placeOf(state, this.fresh ? START : (this.shown?.pages.place ?? this.place));
    this.place = place;
    await super.setState(state, result);
    const pages = this.shown?.pages;
    if (!pages || this.fresh) return;
    const now = pages.place;
    if (place.zoom !== now.zoom) pages.setZoom(place.zoom);
    if (place.page !== now.page || place.top !== now.top) pages.goTo(place);
  }

  /** A link such as `[[Guide.pdf#page=4]]`: the app hands over what follows the name, after `setState`. */
  setEphemeralState(state: unknown): void {
    super.setEphemeralState(state);
    const page = pageOfLink((state as { subpath?: unknown } | null)?.subpath);
    if (page === null) return;
    if (this.fresh) {
      this.place = { ...this.place, page, top: 0 };
      this.shown?.pages.goTo(this.place);
    } else this.stepTo({ page, top: 0 });
  }

  async onLoadFile(_file: TFile) {
    this.build();
    this.clear();
    // Not waited for: the tab is ready at once, also while a password is asked for.
    void this.read();
  }

  async onUnloadFile(_file: TFile) {
    this.clear();
  }

  /** The tab's Reload button. */
  onReload(): void {
    void this.read(true);
  }

  onPaneMenu(menu: Menu, source: string): void {
    if (this.shown && this.shown.pages.place.zoom !== null) {
      menu.addItem((item) => item.setSection('view-actions').setTitle('Fit to width').setIcon('move-horizontal').onClick(() => this.shown?.pages.setZoom(null)));
    }
    if (this.file) {
      menu.addItem((item) => item.setSection('open').setTitle('Open in default app').setIcon('arrow-up-right').onClick(() => this.openOutside()));
    }
    super.onPaneMenu(menu, source);
  }

  private build() {
    if (this.bodyEl) return;
    this.contentEl.addClass('pdf-viewer');
    this.barEl = this.contentEl.createDiv({ cls: 'pdf-viewer-find-frame' });
    this.bodyEl = this.contentEl.createDiv({ cls: 'pdf-viewer-body' });
    this.noteEl = this.contentEl.createDiv({ cls: 'pdf-viewer-note' });
    this.infoEl = this.contentEl.createDiv({ cls: 'pdf-viewer-info' });
  }

  /** Lets go of the file, its worker and its pictures. */
  private clear() {
    window.clearTimeout(this.again);
    window.clearTimeout(this.saving);
    this.reading?.abort();
    this.reading = null;
    this.owed = false;
    this.closeFind();
    this.drop(this.shown);
    this.shown = null;
    this.noteEl?.empty();
    this.infoEl?.empty();
  }

  private drop(old: Shown | null) {
    if (!old) return;
    old.finder.clear();
    old.pages.destroy();
    old.pdf.close();
  }

  private later(ms: number, asItIs = false) {
    window.clearTimeout(this.again);
    this.again = window.setTimeout(() => void this.read(asItIs), ms);
  }

  /** Reads the file and shows it at the same place. What is on screen stays until the new pages are ready. */
  private async read(asItIs = false) {
    const file = this.file;
    if (!file) return;
    this.reading?.abort();
    this.owed = !this.contentEl.clientWidth;
    if (this.owed) return;
    const reading = new AbortController();
    this.reading = reading;
    const { signal } = reading;
    if (!this.shown) {
      this.noteEl.empty();
      ui.loadingState(this.noteEl, 'Reading the PDF');
      this.drawInfo();
    }
    let pdf: OpenPdf | null = null;
    try {
      const data = new Uint8Array(await this.app.vault.readBinary(file));
      const bytes = data.byteLength;
      if (signal.aborted) return;
      if (this.shown && !asItIs && !looksWhole(data)) return this.later(GIVE_UP, true);
      if (!bytes) throw new Error('The file is empty');
      pdf = await openPdf(data, {
        ownerDocument: this.contentEl.ownerDocument,
        onPassword: (answer, wrong) => this.askPassword(answer, wrong),
        signal,
      });
      await this.show(pdf, bytes, signal);
    } catch (e) {
      pdf?.close();
      // Half written: the last good pages stay, and the next change reads the file again.
      if (signal.aborted || (this.shown && !asItIs)) return;
      console.debug('PDF viewer:', file.path, e);
      this.broken();
    }
  }

  private async show(pdf: OpenPdf, bytes: number, signal: AbortSignal) {
    const old = this.shown;
    const texts = new Texts(pdf.doc);
    const place = { ...(old?.pages.place ?? this.place) };
    let next: Shown | null = null;
    const pages = await Pages.open(this.bodyEl, pdf.doc, texts, place, {
      go: (target) => void this.follow(target),
      tooltip: (el, text) => setTooltip(el, text),
      onMove: () => next && this.shown === next && this.moved(),
      onText: () => next?.finder.textChanged(),
    });
    pages.el.toggleClass('is-coming', !!old);
    if (old) await Promise.race([pages.drawn, new Promise((done) => window.setTimeout(done, SWAP))]);
    if (signal.aborted) {
      pages.destroy();
      throw signal.reason;
    }
    // Scrolled or zoomed while the new pages were drawn.
    if (old && old.pages.place.zoom !== place.zoom) pages.setZoom(old.pages.place.zoom);
    if (old && (old.pages.place.page !== place.page || old.pages.place.top !== place.top)) pages.goTo(old.pages.place);
    else if (!old && this.place.page !== place.page) pages.goTo(this.place);
    const focused = old?.pages.el.contains(old.pages.el.ownerDocument.activeElement);
    pages.el.removeClass('is-coming');
    this.drop(old);
    this.noteEl.empty();
    next = { pdf, pages, bytes, finder: new Finder(pages, texts, this.bar ?? this.makeBar()) };
    this.shown = next;
    if (this.bar?.words) void next.finder.find(this.bar.words, true);
    const { activeElement, body } = this.contentEl.ownerDocument;
    if (focused || (activeElement === body && this.app.workspace.activeLeaf === this.leaf)) pages.el.focus({ preventScroll: true });
    this.drawInfo();
  }

  private askPassword(answer: (password: string) => void, wrong: boolean) {
    this.drop(this.shown);
    this.shown = null;
    this.noteEl.empty();
    this.drawInfo();
    const box = this.noteEl.createDiv({ cls: 'pdf-viewer-message' });
    const field = ui.field(box, { label: 'This PDF asks for a password' });
    const send = () => {
      if (!input.value) return input.focus();
      const password = input.value;
      input.value = '';
      this.noteEl.empty();
      ui.loadingState(this.noteEl, 'Reading the PDF');
      answer(password);
    };
    const input = ui.textInput(field.control, { secret: true, onEnter: send });
    if (wrong) field.setError('That password does not open it');
    ui.button(box, { text: 'Open', variant: 'primary', onClick: send });
    if (this.app.workspace.activeLeaf === this.leaf) input.focus();
  }

  private broken() {
    this.closeFind();
    this.drop(this.shown);
    this.shown = null;
    this.noteEl.empty();
    const box = this.noteEl.createDiv({ cls: 'pdf-viewer-message' });
    ui.emptyState(box, 'Helenite cannot show this file');
    ui.button(box, { text: 'Open in default app', icon: 'arrow-up-right', onClick: () => this.openOutside() });
    this.drawInfo();
  }

  private openOutside() {
    // Obsidian keeps this one out of its typings.
    if (this.file) (this.app as unknown as { openWithDefaultApp(path: string): void }).openWithDefaultApp(this.file.path);
  }

  private async follow(target: LinkTarget) {
    const doc = this.shown?.pdf.doc;
    const place = doc && (await resolveLink(doc, target).catch(() => null));
    if (place && doc === this.shown?.pdf.doc) this.stepTo(place);
  }

  /** Goes there as a step of the tab's history. */
  private stepTo(place: { page: number; top: number }) {
    void this.leaf.setViewState({ type: VIEW_TYPE_PDF, state: { ...this.getState(), ...place } });
  }

  private moved() {
    this.drawInfo();
    window.clearTimeout(this.saving);
    // Kept for the next start of the app.
    this.saving = window.setTimeout(() => void this.app.workspace.requestSaveLayout(), 500);
  }

  private onKey(e: KeyboardEvent) {
    if (e.defaultPrevented || !(e.metaKey || e.ctrlKey) || e.altKey) return;
    const pages = this.shown?.pages;
    if (!pages) return;
    const key = e.key.toLowerCase();
    if (key === 'f' && !e.shiftKey) this.openFind();
    else if (key === 'g' && this.bar?.el.isConnected) this.shown?.finder.step(e.shiftKey ? -1 : 1);
    else if (key === '=' || key === '+') pages.step(1);
    else if (key === '-') pages.step(-1);
    else if (key === '0') pages.setZoom(null);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  private makeBar(): FindBar {
    const bar = new FindBar(this.barEl, {
      query: (words) => void this.shown?.finder.find(words),
      step: (dir) => this.shown?.finder.step(dir),
      close: () => {
        this.closeFind();
        this.shown?.pages.el.focus({ preventScroll: true });
      },
    });
    bar.el.remove();
    this.bar = bar;
    return bar;
  }

  private openFind() {
    if (!this.shown || !this.bar) return;
    const open = this.bar.el.isConnected;
    if (!open) this.barEl.append(this.bar.el);
    // Some words selected on one line are what you look for.
    const selected = this.contentEl.ownerDocument.getSelection()?.toString().trim() ?? '';
    const inPages = this.shown.pages.el.contains(this.contentEl.ownerDocument.getSelection()?.anchorNode ?? null);
    if (inPages && selected && selected.length < 100 && !selected.includes('\n')) this.bar.setWords(selected);
    this.bar.focus();
    void this.shown.finder.find(this.bar.words);
  }

  private closeFind() {
    if (!this.bar?.el.isConnected) return;
    this.bar.el.remove();
    this.shown?.finder.clear();
  }

  private drawInfo() {
    if (!this.infoEl || !this.file) return;
    const pages = this.shown?.pages;
    const texts = facts({ page: pages?.page, pages: pages?.count, zoom: pages?.zoom, bytes: this.shown?.bytes ?? this.file.stat.size });
    if (this.infoEl.childElementCount === texts.length) texts.forEach((text, i) => (this.infoEl.children[i]!.textContent = text));
    else {
      this.infoEl.empty();
      for (const text of texts) this.infoEl.createSpan({ text });
    }
  }
}
