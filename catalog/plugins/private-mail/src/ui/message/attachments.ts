// The files that came with a message. Saving one is the only way it gets out of the database.
import { ui } from 'helenite';
import { normalizePath, type App } from 'obsidian';
import { fileName, freeName, sizeOf } from './files';

export const FOLDER = 'Mail/Attachments';

export interface Attached {
  name: string;
  content: Uint8Array;
}

/** Where a new file goes: makes the folder, and a name from a stranger into a safe one that is free. */
export async function freePath(app: App, into: string, name: string): Promise<string> {
  const { adapter } = app.vault;
  let folder = '';
  for (const part of into.split('/')) {
    folder = normalizePath(`${folder}/${part}`);
    if (!(await adapter.exists(folder))) await app.vault.createFolder(folder);
  }
  const taken = new Set((await adapter.list(folder)).files.map((f) => f.slice(f.lastIndexOf('/') + 1).toLowerCase()));
  return `${folder}/${freeName(fileName(name), (n) => taken.has(n.toLowerCase()))}`;
}

async function save(app: App, file: Attached): Promise<void> {
  try {
    const path = await freePath(app, FOLDER, file.name);
    await app.vault.createBinary(path, Uint8Array.from(file.content).buffer);
    ui.notice(`Saved to ${path}`, { kind: 'success' });
  } catch (e) {
    ui.notice(`“${file.name}” could not be saved: ${e instanceof Error ? e.message : String(e)}`, { kind: 'error' });
  }
}

export function drawAttachments(parent: HTMLElement, app: App, files: readonly Attached[]): void {
  if (!files.length) return;
  const box = parent.createDiv({ cls: 'private-mail-group private-mail-files' });
  for (const file of files) {
    const row = box.createDiv({ cls: 'private-mail-file' });
    row.createSpan({ cls: 'private-mail-file-name', text: file.name });
    row.createSpan({ cls: 'private-mail-file-size', text: sizeOf(file.content.byteLength) });
    ui.button(row, { icon: 'download', label: `Save to ${FOLDER}`, variant: 'icon', onClick: () => save(app, file) });
  }
}
