// Saves the pictures of one paste or drop and writes their links, as one change to the note.
import { ui } from 'helenite';
import { type App, type Editor, type MarkdownFileInfo, type TFile } from 'obsidian';
import { FALLBACK, freePath, isSet, type FolderConfig } from './folder';
import { block, insertInto } from './insert';
import { fileName } from './pick';

export interface Taken {
  files: File[];
  how: 'paste' | 'drop';
  editor: Editor;
  info: MarkdownFileInfo;
  note: TFile;
  /** Where the pictures go: the selection, or the drop point. Offsets into `before`. */
  from: number;
  to: number;
  before: string;
}

async function pathFor(app: App, name: string, note: TFile): Promise<string> {
  if (isSet(app.vault as unknown as FolderConfig)) return app.fileManager.getAvailablePathForAttachment(name, note.path);
  if (!app.vault.getAbstractFileByPath(FALLBACK)) {
    // Someone else may make it first; saving says if it is not there.
    await app.vault.createFolder(FALLBACK).catch(() => undefined);
  }
  return freePath(FALLBACK, name, (path) => app.vault.adapter.exists(path));
}

function write(app: App, taken: Taken, links: string[]): void | Promise<unknown> {
  const { editor, info, note, before } = taken;
  if (info.file !== note) return app.vault.process(note, (data) => insertInto(data, before, taken.from, taken.to, links));
  // Typed on while it saved: go where the cursor is now.
  const same = editor.getValue() === before;
  const from = same ? editor.offsetToPos(taken.from) : editor.getCursor('from');
  const to = same ? editor.offsetToPos(taken.to) : editor.getCursor('to');
  const text = block(links, editor.getLine(from.line).slice(0, from.ch));
  const at = editor.posToOffset(from);
  editor.replaceRange(text, from, to, 'input.paste');
  editor.setCursor(editor.offsetToPos(at + text.length));
}

export async function savePictures(app: App, taken: Taken): Promise<void> {
  const { files, how, note } = taken;
  const saved: TFile[] = [];
  try {
    const now = new Date();
    for (const file of files) {
      const data = await file.arrayBuffer();
      saved.push(await app.vault.createBinary(await pathFor(app, fileName(file, how, now), note), data));
    }
    const links = saved.map((file) => {
      const link = app.fileManager.generateMarkdownLink(file, note.path);
      return link.startsWith('!') ? link : `!${link}`;
    });
    await write(app, taken, links);
  } catch (e) {
    console.error('[note-pictures]', e);
    // The note has no link to them, so they would only be left behind.
    for (const file of saved) await app.vault.delete(file).catch(() => undefined);
    ui.notice(`Could not save the picture: ${e instanceof Error ? e.message : String(e)}`, { kind: 'error' });
  }
}
