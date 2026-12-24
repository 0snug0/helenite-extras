// File menu: copy a file's path or link, duplicate it, show it in Finder or open it in its own app.
import { ui } from 'helenite';
import { Plugin, TFile, TFolder, TextFileView, type Menu, type TAbstractFile } from 'obsidian';
import { LINES, isNote, menuLines, projectPath, splitExtension, type Line } from './lines';

/** Desktop calls on the app that the public types leave out. */
interface Shell {
  showInFolder?(path: string): void;
  openWithDefaultApp?(path: string): void;
}

export default class FileMenuPlugin extends Plugin {
  onload(): void {
    this.registerEvent(
      this.app.workspace.on('file-menu', (menu, file) => {
        for (const { line, title } of menuLines(target(file), titles(menu))) {
          const run = this.action(line, file);
          if (run) menu.addItem((i) => i.setTitle(title).setIcon(LINES[line].icon).setSection('system').onClick(run));
        }
      }),
    );
    this.noteCommand('copy-path', 'path');
    this.noteCommand('copy-full-path', 'full-path');
    this.noteCommand('copy-link', 'link');
    this.noteCommand('duplicate', 'duplicate');
  }

  private noteCommand(id: string, line: Line): void {
    this.addCommand({
      id,
      name: `${LINES[line].title} of the current note`,
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file || !isNote(target(file))) return false;
        const run = this.action(line, file);
        if (!run) return false;
        if (!checking) run();
        return true;
      },
    });
  }

  /** What a line does for this file, or null when the app cannot do it. */
  private action(line: Line, file: TAbstractFile): (() => void) | null {
    const shell = this.app as unknown as Shell;
    const adapter = this.app.vault.adapter as unknown as { getFullPath?(path: string): string };
    switch (line) {
      case 'duplicate':
        return file instanceof TFile ? () => void this.duplicate(file) : null;
      case 'link':
        return file instanceof TFile ? () => void this.copy(this.app.fileManager.generateMarkdownLink(file, '')) : null;
      case 'path':
        return () => void this.copy(projectPath(file.path));
      case 'full-path':
        return adapter.getFullPath ? () => void this.copy(adapter.getFullPath!(file.path)) : null;
      case 'open':
        return shell.openWithDefaultApp ? () => shell.openWithDefaultApp!(file.path) : null;
      case 'finder':
        return shell.showInFolder ? () => shell.showInFolder!(file.path) : null;
    }
  }

  private async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      ui.notice(`Copied ${text}`);
    } catch (e) {
      ui.notice(`Could not copy: ${message(e)}`, { kind: 'error' });
    }
  }

  private async duplicate(file: TFile): Promise<void> {
    try {
      // Typing not yet written to disk goes into the copy too.
      for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
        const view = leaf.view;
        if (view instanceof TextFileView && view.file === file) await view.save();
      }
      const vault = this.app.vault as typeof this.app.vault & { getAvailablePath(path: string, extension: string): string };
      const copy = await vault.copy(file, vault.getAvailablePath(...splitExtension(file.path, file.extension)));
      await this.app.workspace.getLeaf(false).openFile(copy);
    } catch (e) {
      ui.notice(`Could not duplicate ${file.name}: ${message(e)}`, { kind: 'error' });
    }
  }
}

/** The titles already in a menu. `items` is not in the public types; a separator has no title. */
const titles = (menu: Menu): string[] => (menu as unknown as { items?: { titleEl?: { textContent: string | null } }[] }).items?.map((i) => i.titleEl?.textContent ?? '') ?? [];
const target = (file: TAbstractFile) => ({ folder: file instanceof TFolder, extension: file instanceof TFile ? file.extension : '' });
const message = (e: unknown): string => (e instanceof Error ? e.message : String(e));
