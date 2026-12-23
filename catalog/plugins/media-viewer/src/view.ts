// The viewer's tab. One file per tab state, so each file is a step of the tab's Back and Forward.
import { FileView, TFile, setIcon, type Menu, type WorkspaceLeaf } from 'obsidian';
import { ui } from 'helenite';
import { facts, kindOf, step, viewable } from './kinds';
import { drawStage, type Stage } from './stage';

export const VIEW_TYPE_MEDIA = 'media-viewer';

const ICONS = { image: 'image', video: 'film', audio: 'music' } as const;

export class MediaView extends FileView {
  private stage: Stage | null = null;
  private actions: HTMLElement[] = [];
  private infoEl!: HTMLElement;
  private stageEl!: HTMLElement;
  private dims: { width?: number; height?: number } = {};

  constructor(leaf: WorkspaceLeaf) {
    super(leaf);
    this.allowNoFile = false;
  }

  getViewType() { return VIEW_TYPE_MEDIA; }
  getIcon() { return ICONS[kindOf(this.file?.extension ?? '') ?? 'image']; }
  getDisplayText() { return this.file?.basename ?? 'Media'; }
  canAcceptExtension(extension: string) { return kindOf(extension) !== null; }

  async onOpen() {
    this.build();
    // Arrow keys step through the folder while this tab is the active one and nothing else wants them.
    this.registerDomEvent(document, 'keydown', (e) => this.onKey(e));
    this.registerEvent(this.app.vault.on('modify', (f) => f === this.file && this.draw()));
    this.registerEvent(this.app.vault.on('create', () => this.drawInfo()));
    this.registerEvent(this.app.vault.on('delete', () => this.drawInfo()));
  }

  async onClose() {
    this.stage?.stop();
    this.stage = null;
  }

  async onLoadFile(_file: TFile) {
    this.build();
    this.draw();
  }

  async onUnloadFile(_file: TFile) {
    this.stage?.stop();
    this.stage = null;
  }

  async onRename(file: TFile) {
    await super.onRename(file);
    this.draw();
  }

  onPaneMenu(menu: Menu, source: string): void {
    if (this.file) {
      menu.addItem((item) => item.setSection('open').setTitle('Open in default app').setIcon('arrow-up-right').onClick(() => this.openOutside()));
    }
    super.onPaneMenu(menu, source);
  }

  private build() {
    if (this.stageEl) return;
    this.contentEl.addClass('media-viewer');
    this.stageEl = this.contentEl.createDiv({ cls: 'media-viewer-stage' });
    this.infoEl = this.contentEl.createDiv({ cls: 'media-viewer-info' });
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
    // Not from another pane, a dialog, a text box or the play bar.
    if (t && t !== document.body && !this.containerEl.contains(t)) return;
    if (t?.closest('video, audio, input, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
    this.go(e.key === 'ArrowLeft' ? -1 : 1);
  }

  private draw() {
    this.stage?.stop();
    this.stage = null;
    this.dims = {};
    this.stageEl.empty();
    this.stageEl.removeClass('is-actual', 'is-broken');
    const file = this.file;
    const kind = kindOf(file?.extension ?? '');
    this.drawActions(kind === 'image');
    this.drawInfo();
    if (!file) return;
    if (!kind) return this.broken();
    const path = file.path;
    const current = () => this.file === file && file.path === path;
    this.stage = drawStage(this.stageEl, kind, this.app.vault.getResourcePath(file), file.name, {
      onReady: (width, height) => {
        if (!current()) return;
        this.dims = { width, height };
        this.drawInfo();
      },
      onError: () => current() && this.broken(),
      onZoom: (actual) => this.drawZoom(actual),
    });
  }

  private broken() {
    this.stage?.stop();
    this.stage = null;
    this.stageEl.empty();
    this.stageEl.addClass('is-broken');
    this.drawActions(false);
    const box = this.stageEl.createDiv({ cls: 'media-viewer-broken' });
    ui.emptyState(box, 'Helenite cannot show this file');
    ui.button(box, { text: 'Open in default app', icon: 'arrow-up-right', onClick: () => this.openOutside() });
  }

  /** The header's actions, added last first: each one goes in front of the one before it. */
  private drawActions(zoom: boolean) {
    for (const el of this.actions) el.remove();
    this.actions = [];
    if (zoom) this.actions.push(this.addAction('scan', 'Actual size', () => this.stage?.toggle()));
    if (this.siblings().length > 1) {
      this.actions.push(this.addAction('chevron-right', 'Next in folder', () => this.go(1)));
      this.actions.push(this.addAction('chevron-left', 'Previous in folder', () => this.go(-1)));
    }
  }

  private drawZoom(actual: boolean) {
    const el = this.actions.find((a) => a.dataset.icon === 'scan' || a.dataset.icon === 'minimize');
    if (!el) return;
    el.dataset.icon = actual ? 'minimize' : 'scan';
    setIcon(el, el.dataset.icon);
    el.setAttribute('aria-label', actual ? 'Fit to tab' : 'Actual size');
  }

  private drawInfo() {
    if (!this.infoEl) return;
    this.infoEl.empty();
    const file = this.file;
    if (!file) return;
    const list = this.siblings();
    for (const text of facts({ extension: file.extension, ...this.dims, bytes: file.stat.size, index: list.indexOf(file), count: list.length })) {
      this.infoEl.createSpan({ text });
    }
  }
}
