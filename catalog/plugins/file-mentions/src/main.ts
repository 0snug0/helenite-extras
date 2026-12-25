// Point at a file: `@` in a session's message box lists files and folders, and a pick writes the path.
import { FileSystemAdapter, Plugin } from 'obsidian';
import { fileMentions } from './mentions';
import { fromFolder } from './path';
import { entries } from './rank';
import { sessionFolder } from './session';

export default class FileMentionsPlugin extends Plugin {
  onload(): void {
    const { vault, workspace } = this.app;
    let on = true;
    this.register(() => (on = false));
    // Every editor loads this, notes too: it acts only inside a message box (`.hel-composer`).
    this.registerEditorExtension(
      fileMentions({
        on: () => on,
        entries: () => entries(vault.getFiles().map((f) => f.path), vault.getAllFolders().map((f) => f.path), workspace.getLastOpenFiles()),
        path: (e, box) => fromFolder(e.path, sessionFolder(this.app, box), vault.adapter instanceof FileSystemAdapter ? vault.adapter.getBasePath() : ''),
      }),
    );
  }
}
