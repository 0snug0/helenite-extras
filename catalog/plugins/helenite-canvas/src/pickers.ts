// Choosing what a new card shows.
import { FuzzySuggestModal, TFile, type App } from 'obsidian';
import { apps } from './apps';
import { IMAGES } from './kinds';

class Pick<T> extends FuzzySuggestModal<T> {
  constructor(app: App, private items: T[], private label: (item: T) => string, private done: (item: T) => void, placeholder: string, empty: string) {
    super(app);
    this.setPlaceholder(placeholder);
    this.emptyStateText = empty;
  }
  getItems(): T[] { return this.items; }
  getItemText(item: T): string { return this.label(item); }
  onChooseItem(item: T): void { this.done(item); }
}

const latest = (files: TFile[]): TFile[] => files.sort((a, b) => b.stat.mtime - a.stat.mtime);

export function pickNote(app: App, done: (file: TFile) => void): void {
  new Pick(app, latest(app.vault.getMarkdownFiles()), (f) => f.path.replace(/\.md$/, ''), done, 'Which note?', 'No note has that name.').open();
}

export function pickPicture(app: App, done: (file: TFile) => void): void {
  const pictures = app.vault.getFiles().filter((f) => IMAGES.includes(f.extension.toLowerCase()));
  new Pick(app, latest(pictures), (f) => f.path, done, 'Which picture?', 'This project has no picture with that name.').open();
}

export function pickApp(app: App, done: (id: string) => void): void {
  new Pick(app, apps(), (a) => a.name, (a) => done(a.id), 'Which app?', 'This project has no app with that name.').open();
}

/** A picture's own shape, at a width that suits a card. */
export async function pictureSize(app: App, file: TFile): Promise<{ width: number; height: number }> {
  const img = new Image();
  img.src = app.vault.getResourcePath(file);
  await img.decode().catch(() => {});
  const [w, h] = [img.naturalWidth || 4, img.naturalHeight || 3];
  const k = Math.min(360 / w, 480 / h);
  return { width: Math.max(80, Math.round(w * k)), height: Math.max(60, Math.round(h * k)) };
}
