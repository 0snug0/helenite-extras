// The vault's notes and the views they are open in. What is internal to a view (`saving`, `lastSavedData`) is read here only.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { TFile, type App } from 'obsidian';
import type { Notes } from './history';
import { sameText } from './lines';

/** Obsidian's TextFileView, with what Helenite and Obsidian keep on it. */
interface NoteView {
  file?: TFile | null;
  saving?: boolean;
  lastSavedData?: string | null;
  getViewData(): string;
  save(): Promise<void>;
}

export function viewsOf(app: App, file: TFile): NoteView[] {
  const out: NoteView[] = [];
  app.workspace.iterateAllLeaves((leaf) => {
    const view = leaf.view as unknown as NoteView;
    if (view?.file === file && typeof view.getViewData === 'function' && typeof view.save === 'function') out.push(view);
  });
  return out;
}

/** An editor has its own line ends, so those alone are not typing. */
const isTyped = (view: NoteView) => typeof view.lastSavedData === 'string' && !sameText(view.getViewData(), view.lastSavedData);

/** What is typed in the note's views and not saved, apart from a view that is saving it now. */
export const typedIn = (views: NoteView[]): string[] => views.filter((v) => !v.saving && isTyped(v)).map((v) => v.getViewData());

export class VaultNotes implements Notes {
  constructor(private app: App) {}

  private file(path: string): TFile {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) throw new Error('The note is no longer there.');
    return file;
  }

  async read(path: string): Promise<string> {
    return this.app.vault.read(this.file(path));
  }

  async saveTyping(path: string): Promise<void> {
    for (const view of viewsOf(this.app, this.file(path))) if (isTyped(view)) await view.save();
  }

  async replace(path: string, expected: string, text: string): Promise<boolean> {
    const file = this.file(path);
    // A note in another encoding was read with characters lost, and would be written so.
    if (!Buffer.from(await this.app.vault.readBinary(file)).equals(Buffer.from(expected, 'utf8'))) {
      if ((await this.app.vault.read(file)) !== expected) return false;
      throw new Error('The note is not saved as UTF-8, so its text could be damaged.');
    }
    let done = false;
    await this.app.vault.process(file, (now) => {
      if (now !== expected || typedIn(viewsOf(this.app, file)).length || viewsOf(this.app, file).some((v) => v.saving)) return now;
      done = true;
      return text;
    });
    return done;
  }
}

/** This vault's folder for the history, in your Helenite folder. The vault's id goes along when the vault is moved. */
export async function historyFolder(app: App): Promise<string> {
  const vault = app.vault as unknown as { userRoot?: string; configDir: string; adapter: { getBasePath(): string } };
  const base = resolve(vault.adapter.getBasePath());
  const id = await readFile(join(base, vault.configDir, 'vault-id'), 'utf8').then((s) => s.trim(), () => '');
  const name = /^[\w-]{8,64}$/.test(id) ? id : createHash('sha1').update(base).digest('hex');
  return join(vault.userRoot || join(homedir(), '.helenite'), 'note-history', name);
}
