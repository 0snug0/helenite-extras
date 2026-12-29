// A canvas's tab. The file is one step of the tab's Back and Forward.
import { readFileSync } from 'fs';
import { Keymap, TFile, TextFileView, debounce, type WorkspaceLeaf } from 'obsidian';
import { ui, type MenuItemSpec } from 'helenite';
import { addFile, addItems, filesIn, type Adding } from './adding';
import { appName, onAppsChange, openApp } from './apps';
import { openEditor, type Editor } from './editor';
import { addCard, addLine, moveTo, movesWith, patchCard, remove, renameFile } from './edit';
import { appIn, cardOf, cards, text, type Doc } from './format';
import { fit, freePlace, toCanvas, zoomAt, type Camera, type Point, type Rect, type Size } from './geometry';
import { Gestures, type Target } from './gestures';
import { Keeper } from './keeper';
import { showsOf } from './kinds';
import { merge } from './merge';
import { Surface, faceOf, type SurfaceHost } from './surface';

export const VIEW_TYPE_CANVAS = 'helenite-canvas';

/** The bar of buttons over the canvas, which fitting leaves free. */
const BAR = 44;
/** A file that cannot be read may be half written: it says so only when it stays that way. */
const PATIENCE = 500;

export class CanvasView extends TextFileView implements Target, SurfaceHost, Adding {
  private keeper: Keeper | null = null;
  /** The file's text while it is not a canvas that can be read. */
  private raw = '';
  private surface: Surface | null = null;
  private gestures: Gestures | null = null;
  private emptyEl!: HTMLElement;
  private errorEl!: HTMLElement;
  private view: Camera = { x: 0, y: 0, zoom: 1 };
  /** Fitted to the tab, until the user moves: then a resize keeps it fitted. */
  private fitted = true;
  private selected: string | null = null;
  private editor: Editor | null = null;
  private hand = new Map<string, Rect>();
  /** The last change here, so Cmd+Z takes back that one and nothing done elsewhere since. */
  private last: { from: Doc; to: Doc } | null = null;
  private waiting = 0;

  constructor(leaf: WorkspaceLeaf, private cameras: Map<string, Camera>) {
    super(leaf);
    this.requestSave = debounce(() => void this.save(), 400, true);
  }

  getViewType() { return VIEW_TYPE_CANVAS; }
  getIcon() { return 'layout-dashboard'; }
  getDisplayText() { return this.file?.basename ?? 'Canvas'; }
  canAcceptExtension(extension: string) { return extension === 'canvas'; }
  /** Two fingers sideways move the canvas; they do not go Back. */
  blocksSwipe() { return this.keeper !== null; }

  async onOpen() {
    this.build();
    this.register(onAppsChange(() => this.surface?.drawNames()));
    this.registerDomEvent(this.contentEl, 'keydown', (e) => this.key(e));
    // A write that came while nobody told us is found when the tab is looked at again.
    this.registerDomEvent(window, 'focus', () => void this.look());
    this.registerEvent(this.app.workspace.on('quit', () => this.quit()));
    const watch = new ResizeObserver(() => this.resized());
    watch.observe(this.contentEl);
    this.register(() => watch.disconnect());
  }

  private build() {
    if (this.surface) return;
    const el = this.contentEl;
    el.addClass('hcanvas');
    this.surface = this.addChild(new Surface(el, this));
    this.gestures = this.addChild(new Gestures(this.surface, this));
    this.emptyEl = el.createDiv({ cls: 'hcanvas-empty' });
    ui.emptyState(this.emptyEl, 'Add a card with +, or drop a note here.');
    this.emptyEl.hide();
    this.errorEl = el.createDiv({ cls: 'hcanvas-error' });
    this.errorEl.hide();
    const bar = ui.toolbar(el, { label: 'Canvas' });
    bar.addClass('hcanvas-bar');
    ui.button(bar, { variant: 'icon', icon: 'scan', label: 'Fit to tab', onClick: () => this.fitAll() });
    const add = ui.button(bar, { variant: 'icon', icon: 'plus', label: 'Add a card', onClick: () => {
      if (!this.canEdit()) return;
      const r = add.el.getBoundingClientRect();
      ui.menu(addItems(this), { x: r.left, y: r.bottom }, { doc: add.el.ownerDocument });
    } });
    add.el.setAttribute('aria-haspopup', 'menu');
  }

  // The file

  getViewData(): string {
    return this.keeper && this.keeper.broken === null ? this.keeper.output() : this.raw;
  }

  setViewData(data: string, clear: boolean): void {
    this.build();
    if (clear) this.clear();
    this.raw = data;
    if (this.keeper) return this.keeper.take(data);
    const file = this.file;
    if (!file) return;
    try {
      this.keeper = Keeper.open(data, {
        read: () => this.app.vault.read(file),
        write: async (out) => {
          const me = this as unknown as { saving: boolean; lastSavedData: string };
          me.saving = true;
          try {
            await this.app.vault.modify(file, out);
            me.lastSavedData = out;
          } finally {
            me.saving = false;
          }
        },
      }, { held: () => this.held(), onTaken: (copies) => this.taken(copies), onBroken: (why) => this.brokenSoon(why) });
    } catch (e) {
      this.showBroken(e instanceof Error ? e.message : String(e));
      return;
    }
    this.showBroken(null);
    const kept = this.cameras.get(file.path);
    this.fitted = !kept;
    if (kept) this.view = kept;
    this.redraw();
    this.resized();
  }

  clear(): void {
    window.clearTimeout(this.waiting);
    this.gestures?.cancel();
    this.editor?.close();
    this.keeper = null;
    this.selected = null;
    this.last = null;
    this.hand.clear();
    this.surface?.draw({ rest: {}, nodes: [], edges: [] }, null);
  }

  async save(): Promise<void> {
    try {
      await this.keeper?.save();
    } catch (e) {
      console.error('Canvas:', e);
      ui.notice(`${this.file?.name ?? 'The canvas'} could not be saved: ${e instanceof Error ? e.message : String(e)}`, { kind: 'error', timeoutMs: 0, action: { text: 'Try again', onClick: () => void this.save() } });
    }
  }

  private quit() {
    const file = this.file;
    const adapter = this.app.vault.adapter as unknown as { getFullPath(p: string): string; writeSync?(p: string, data: string): void };
    if (!file || !adapter.writeSync) return;
    this.editor?.close();
    try {
      this.keeper?.flush({ read: () => readFileSync(adapter.getFullPath(file.path), 'utf8'), write: (out) => adapter.writeSync!(file.path, out) });
    } catch (e) {
      console.error('Canvas:', e);
    }
  }

  async onUnloadFile(file: TFile): Promise<void> {
    this.gestures?.cancel();
    this.editor?.close();
    if (this.app.vault.getAbstractFileByPath(file.path) === file) {
      await super.onUnloadFile(file);
      if (this.keeper?.dirty) await this.rescue(file, this.keeper.output());
    }
    this.clear();
  }

  /** The file cannot be read or written, and the tab goes away: what was changed here gets a file of its own. */
  private async rescue(file: TFile, out: string): Promise<void> {
    const folder = file.parent && !file.parent.isRoot() ? `${file.parent.path}/` : '';
    for (let n = 1; ; n++) {
      const path = `${folder}${file.basename} (my changes${n > 1 ? ` ${n}` : ''}).canvas`;
      if (await this.app.vault.adapter.exists(path)) continue;
      await this.app.vault.create(path, out);
      ui.notice(`${file.name} could not be saved. Your changes are in ${path}.`, { kind: 'error', timeoutMs: 0 });
      return;
    }
  }

  private async look() {
    const file = this.file;
    if (!file || !this.keeper) return;
    const now = await this.app.vault.read(file).catch(() => null);
    if (now !== null && this.file === file) this.keeper?.take(now);
  }

  private held(): Map<string, string> {
    const out = new Map([...this.hand.keys()].map((id) => [id, text(this.card(id) ?? {}, 'text')]));
    if (this.editor) out.set(this.editor.id, this.editor.before);
    return out;
  }

  /** What is on disk is in: draw it, and go on with what the user was doing. */
  private taken(copies: string[]) {
    const e = this.editor;
    if (e) {
      const card = this.card(e.id);
      if (!card || typeof card.text !== 'string') e.close();
      else if (card.text !== this.typed) {
        this.typed = e.before = card.text;
        e.setText(card.text);
      }
    }
    if (this.selected && !this.card(this.selected) && !this.doc().edges.some((l) => (l as { id?: string }).id === this.selected)) this.selected = null;
    this.redraw();
    if (this.fitted && !e && !this.hand.size) this.fitAll();
    if (this.keeper?.dirty) this.requestSave();
    if (copies.length) ui.notice('A card you changed was also changed elsewhere. Both texts are kept: the other one is in a card beside yours.', { timeoutMs: 10_000 });
  }

  private brokenSoon(why: string | null) {
    window.clearTimeout(this.waiting);
    if (why === null) return this.showBroken(null);
    this.waiting = window.setTimeout(() => {
      this.gestures?.cancel();
      this.editor?.close();
      this.showBroken(why);
    }, PATIENCE);
  }

  private showBroken(why: string | null) {
    this.errorEl.empty();
    this.errorEl.toggle(why !== null);
    this.contentEl.toggleClass('is-broken', why !== null);
    if (why === null) return;
    ui.errorState(this.errorEl, `This file cannot be read as a canvas, so it is left as it is. ${why}`, () => void this.reread());
    ui.button(this.errorEl, { text: 'Open in default app', icon: 'arrow-up-right', onClick: () => (this.app as unknown as { openWithDefaultApp(p: string): void }).openWithDefaultApp(this.file!.path) });
  }

  private async reread() {
    if (this.file) this.setViewData(await this.app.vault.read(this.file), false);
  }

  /** A note, a picture or a folder was renamed in Helenite. */
  renamed(from: string, to: string) {
    if (!this.keeper) return;
    const doc = renameFile(this.keeper.doc, from, to);
    if (doc === this.keeper.doc) return;
    this.keeper.doc = doc;
    this.redraw();
    void this.save();
  }

  // Drawing

  private doc(): Doc {
    return this.keeper?.doc ?? { rest: {}, nodes: [], edges: [] };
  }
  private card(id: string) {
    return cardOf(this.doc(), id);
  }

  private redraw() {
    this.surface?.draw(this.doc(), this.selected);
    this.emptyEl.toggle(this.keeper !== null && !cards(this.doc()).length);
  }

  private setCamera(c: Camera) {
    this.view = c;
    this.surface?.look(c);
    if (!this.file) return;
    if (this.fitted) this.cameras.delete(this.file.path);
    else this.cameras.set(this.file.path, c);
  }

  private resized() {
    if (!this.surface || !this.keeper) return;
    if (this.fitted) this.fitAll();
    else this.surface.look(this.view);
  }

  private fitAll() {
    if (!this.surface) return;
    const size = this.surface.size();
    if (!size.width || !size.height) return;
    this.fitted = true;
    this.setCamera(fit(cards(this.doc()).map(faceOf), size, BAR));
  }

  /** One finished change: drawn, saved, and what Cmd+Z takes back. `before` is this canvas without it. */
  private change(doc: Doc, before: Doc = this.doc()) {
    if (!this.keeper || doc === before) return;
    this.keeper.doc = doc;
    this.last = { from: doc, to: before };
    this.fitted = false;
    this.setCamera(this.view);
    this.redraw();
    this.requestSave();
  }

  private undo() {
    if (!this.last || !this.keeper) return;
    const now = this.keeper.doc;
    const { doc } = merge(this.last.from, this.last.to, now);
    this.change(doc, now);
  }

  // What the cards ask for (SurfaceHost)

  path() { return this.file?.path ?? ''; }
  appName(id: string) { return appName(id); }
  isHeld(id: string) { return this.hand.has(id) || this.editor?.id === id; }
  setText(id: string, value: string) { this.change(patchCard(this.doc(), id, { text: value })); }

  openCard(id: string) {
    const card = this.card(id);
    if (!card) return;
    const shows = showsOf(card);
    if (card.type === 'group') return void this.renameGroup(id);
    if (shows === 'text') return this.edit(id);
    if (shows === 'app') {
      const app = appIn(text(card, 'text'))!;
      return void openApp(app).then((ok) => ok || ui.notice(`${appName(app)} could not be opened.`, { kind: 'error' }));
    }
    if (shows === 'link' && /^https?:\/\//i.test(text(card, 'url'))) return void window.open(text(card, 'url'), '_blank');
    if (card.type !== 'file') return;
    const file = this.app.vault.getAbstractFileByPath(text(card, 'file'));
    if (file instanceof TFile) void this.app.workspace.openLinkText(file.path + text(card, 'subpath'), this.path(), 'tab');
    else ui.notice(`${text(card, 'file')} could not be found.`, { kind: 'error' });
  }

  // What the pointer does (Target)

  camera() { return this.view; }
  canEdit() { return this.keeper !== null && this.keeper.broken === null; }
  rect(id: string): Rect | null {
    const c = this.card(id);
    return c ? { x: c.x, y: c.y, width: c.width, height: c.height } : null;
  }
  point(e: { clientX: number; clientY: number }): Point {
    const box = this.surface!.el.getBoundingClientRect();
    return toCanvas(this.view, { x: e.clientX - box.left, y: e.clientY - box.top });
  }
  pan(dx: number, dy: number) {
    this.fitted = false;
    this.setCamera({ ...this.view, x: this.view.x + dx, y: this.view.y + dy });
  }
  zoom(at: Point, by: number) {
    this.fitted = false;
    this.setCamera(zoomAt(this.view, at, by));
  }
  select(id: string | null) {
    if (this.editor && this.editor.id !== id) this.editor.close();
    if (id === this.selected) return;
    this.selected = id;
    this.redraw();
  }

  grab(id: string, edges: string | null): string[] {
    const ids = edges ? [id] : movesWith(this.doc(), id);
    this.hand = new Map(ids.map((k) => [k, this.rect(k)!]));
    this.fitted = false;
    return ids;
  }
  move(places: Map<string, Partial<Rect>>) {
    if (!this.keeper) return;
    this.keeper.doc = moveTo(this.keeper.doc, places);
    this.redraw();
  }
  drop(cancelled: boolean) {
    const from = this.hand;
    this.hand = new Map();
    if (!cancelled) this.change(this.doc(), moveTo(this.doc(), from));
  }

  join(from: Parameters<Target['join']>[0], to: Parameters<Target['join']>[1]) {
    const { doc, id } = addLine(this.doc(), from, to);
    this.selected = id;
    if (doc === this.doc()) this.redraw();
    else this.change(doc);
  }

  open(id: string, inside: boolean) {
    const card = this.card(id);
    // Inside a note a double click picks a word, as in any note. A text card is written in instead.
    if (card && (!inside || showsOf(card) === 'text')) this.openCard(id);
  }

  dropFiles(e: DragEvent, at: Point) {
    const files = filesIn(this.app, e.dataTransfer, this.path());
    if (!files.length) return void ui.notice('Only a note or another file of this project can be dropped here.');
    void (async () => { for (const f of files) await addFile(this, f, at); })();
  }

  menu(e: MouseEvent, id: string | null) {
    e.preventDefault();
    if (!this.canEdit()) return;
    const card = id ? this.card(id) : null;
    const items: MenuItemSpec[] = [];
    if (!id) items.push(...addItems(this, this.point(e)));
    if (card) {
      const shows = showsOf(card);
      if (card.type === 'group') items.push({ title: 'Rename', icon: 'pencil', onClick: () => void this.renameGroup(card.id) });
      else if (shows === 'text') items.push({ title: 'Edit', icon: 'pencil', onClick: () => this.edit(card.id) });
      else if (shows !== 'unknown') items.push({ title: 'Open', icon: 'arrow-up-right', onClick: () => this.openCard(card.id) });
    }
    if (id) items.push({ title: 'Delete', icon: 'trash-2', danger: true, onClick: () => this.delete(id) });
    ui.menu(items, e);
  }

  // Changes

  private delete(id: string) {
    const doc = remove(this.doc(), id);
    this.selected = null;
    this.change(doc);
  }

  private typed = '';

  private edit(id: string, isNew = false) {
    const card = this.card(id);
    const face = this.surface?.bodyOf(id)?.parentElement;
    if (!card || !face || !this.canEdit() || this.editor?.id === id) return;
    this.editor?.close();
    this.selected = id;
    this.typed = text(card, 'text');
    this.redraw();
    const start = this.typed;
    this.editor = openEditor(face, id, start, {
      type: (value) => {
        if (!this.keeper) return;
        this.typed = value;
        this.keeper.doc = patchCard(this.keeper.doc, id, { text: value });
        this.requestSave();
      },
      done: () => {
        this.editor = null;
        const doc = this.doc();
        // A new card left empty was not wanted.
        if (isNew && this.card(id) && !this.typed.trim()) this.change(remove(doc, id));
        else if (this.card(id) && this.typed !== start) this.change(doc, isNew ? remove(doc, id) : patchCard(doc, id, { text: start }));
        else this.redraw();
        if (this.surface && this.contentEl.contains(document.activeElement) || document.activeElement === document.body) this.surface?.el.focus({ preventScroll: true });
      },
    });
  }

  private async renameGroup(id: string) {
    const label = await ui.prompt(this.app, { title: 'Rename group', action: 'Rename', value: text(this.card(id) ?? {}, 'label') });
    if (label !== null && this.card(id)) this.change(patchCard(this.doc(), id, { label: label.trim() || undefined }));
  }

  write(id: string) { this.edit(id, true); }

  /** Puts a card at a free place near `at`, or near the middle of what is in sight. */
  put(card: { type: string } & Record<string, unknown>, size: Size, at?: Point): string {
    const tab = this.surface!.size();
    const middle = at ?? toCanvas(this.view, { x: tab.width / 2, y: tab.height / 2 });
    const taken = cards(this.doc()).filter((c) => c.type !== 'group').map(faceOf);
    const { doc, id } = addCard(this.doc(), { ...card, ...freePlace(middle, size, taken), ...size });
    this.selected = id;
    this.change(doc);
    this.surface!.el.focus({ preventScroll: true });
    return id;
  }

  private key(e: KeyboardEvent) {
    const at = e.target as HTMLElement;
    if (e.defaultPrevented || at !== this.surface?.el) return;
    const id = this.selected;
    const nudge = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
    if (e.key === 'Escape') {
      if (!this.gestures?.cancel()) this.select(null);
    } else if (!this.canEdit() || this.hand.size) return;
    else if (e.key.toLowerCase() === 'z' && Keymap.isModifier(e, 'Mod')) this.undo();
    else if (!id || e.metaKey || e.ctrlKey || e.altKey) return;
    else if (e.key === 'Delete' || e.key === 'Backspace') this.delete(id);
    else if (e.key === 'Enter') this.openCard(id);
    else if (nudge && this.card(id)) {
      this.change(moveTo(this.doc(), new Map(movesWith(this.doc(), id).map((k) => { const r = this.rect(k)!; return [k, { x: r.x + nudge[0]!, y: r.y + nudge[1]! }]; }))));
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
}
