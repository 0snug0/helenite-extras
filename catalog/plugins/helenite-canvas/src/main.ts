// Canvas: a .canvas file opens as cards side by side, joined by lines. A card can be a running app.
import { Plugin, TFile, TFolder, debounce } from 'obsidian';
import { ui } from 'helenite';
import { renameFile } from './edit';
import { parse, serialize } from './format';
import type { Camera } from './geometry';
import { CanvasView, VIEW_TYPE_CANVAS } from './view';

export default class CanvasPlugin extends Plugin {
  /** Where each canvas was left, for as long as Helenite runs. */
  private cameras = new Map<string, Camera>();
  private renames: { from: string; to: string }[] = [];

  onload(): void {
    this.registerView(VIEW_TYPE_CANVAS, (leaf) => new CanvasView(leaf, this.cameras));
    this.registerExtensions(['canvas'], VIEW_TYPE_CANVAS);
    this.addCommand({ id: 'new', name: 'New canvas', icon: 'layout-dashboard', callback: () => void this.create() });
    this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => {
      if (file instanceof TFolder) menu.addItem((i) => i.setTitle('New canvas').setIcon('layout-dashboard').onClick(() => void this.create(file)));
    }));
    const follow = debounce(() => void this.follow(), 200, true);
    this.registerEvent(this.app.vault.on('rename', (file, from) => {
      this.renames.push({ from, to: file.path });
      follow();
    }));
  }

  private async create(folder: TFolder = this.app.fileManager.getNewFileParent(this.app.workspace.getActiveFile()?.path ?? '')): Promise<void> {
    const at = folder.isRoot() ? '' : `${folder.path}/`;
    let path = `${at}Untitled.canvas`;
    for (let n = 1; this.app.vault.getAbstractFileByPath(path); n++) path = `${at}Untitled ${n}.canvas`;
    try {
      await this.app.workspace.getLeaf('tab').openFile(await this.app.vault.create(path, '{}'));
    } catch (e) {
      ui.notice(`The canvas could not be made: ${e instanceof Error ? e.message : String(e)}`, { kind: 'error' });
    }
  }

  /** A renamed note or picture keeps its card, on open canvases and closed ones. */
  private async follow(): Promise<void> {
    const renames = this.renames.splice(0);
    const open = new Map(this.app.workspace.getLeavesOfType(VIEW_TYPE_CANVAS).flatMap((l) => (l.view instanceof CanvasView && l.view.file ? [[l.view.file, l.view] as const] : [])));
    for (const view of open.values()) for (const r of renames) view.renamed(r.from, r.to);
    for (const file of this.app.vault.getFiles()) {
      if (file.extension !== 'canvas' || open.has(file as TFile)) continue;
      await this.app.vault.process(file, (source) => {
        try {
          const doc = parse(source);
          const next = renames.reduce((d, r) => renameFile(d, r.from, r.to), doc);
          return next === doc ? source : serialize(next);
        } catch {
          return source; // Not a canvas that can be read: left alone.
        }
      }).catch((e: unknown) => console.error('Canvas:', file.path, e));
    }
  }
}
