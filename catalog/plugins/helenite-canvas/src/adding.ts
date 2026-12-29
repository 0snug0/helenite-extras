// New cards: the + menu, and files dropped on the canvas.
import { TFile, type App } from 'obsidian';
import type { MenuItemSpec } from 'helenite';
import { appBlock } from './format';
import type { Point, Size } from './geometry';
import { IMAGES } from './kinds';
import { pickApp, pickNote, pickPicture, pictureSize } from './pickers';

const SIZES = { text: { width: 260, height: 140 }, note: { width: 340, height: 300 }, app: { width: 400, height: 340 } };

export interface Adding {
  app: App;
  /** Puts a card at a free place near `at`, or near the middle of what is in sight. Its id. */
  put(card: { type: string } & Record<string, unknown>, size: Size, at?: Point): string;
  /** Opens a new text card for writing. */
  write(id: string): void;
}

export function addItems(to: Adding, at?: Point): MenuItemSpec[] {
  return [
    { title: 'Text', icon: 'type', onClick: () => to.write(to.put({ type: 'text', text: '' }, SIZES.text, at)) },
    { title: 'Note', icon: 'file-text', onClick: () => pickNote(to.app, (f) => void addFile(to, f, at)) },
    { title: 'App', icon: 'layout-grid', onClick: () => pickApp(to.app, (id) => void to.put({ type: 'text', text: appBlock(id) }, SIZES.app, at)) },
    { title: 'Picture', icon: 'image', onClick: () => pickPicture(to.app, (f) => void addFile(to, f, at)) },
  ];
}

export async function addFile(to: Adding, file: TFile, at?: Point): Promise<void> {
  const size = IMAGES.includes(file.extension.toLowerCase()) ? await pictureSize(to.app, file) : SIZES.note;
  to.put({ type: 'file', file: file.path }, size, at);
}

/** The project's files in a drag: one from the file list, or links from a note. */
export function filesIn(app: App, data: DataTransfer | null, canvasPath: string): TFile[] {
  const path = data?.getData('application/x-helenite-path') ?? '';
  const links = [...(data?.getData('text/plain') ?? '').matchAll(/^!?\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$/gm)].map((m) => m[1]!);
  const found = path ? [app.vault.getAbstractFileByPath(path)] : links.map((l) => app.metadataCache.getFirstLinkpathDest(l.split('#')[0]!, canvasPath));
  return found.filter((f): f is TFile => f instanceof TFile && f.path !== canvasPath);
}
