// Appends to the vault folder through a directory handle from the browser's folder picker (File System Access).
import { CONFIG_FILE, USAGE_FOLDER, parseConfig, serializeConfig, type UsageConfig } from '@helenite/usage-schema';

/** The slice of FileSystemDirectoryHandle that is used. */
export interface DirHandle {
  name: string;
  queryPermission?(o: { mode: 'readwrite' }): Promise<string>;
  requestPermission?(o: { mode: 'readwrite' }): Promise<string>;
  getFileHandle(name: string, o?: { create?: boolean }): Promise<FileHandleLike>;
  getDirectoryHandle(name: string, o?: { create?: boolean }): Promise<DirHandle>;
}
export interface FileHandleLike {
  getFile(): Promise<{ size: number; text(): Promise<string> }>;
  createWritable(o?: { keepExistingData?: boolean }): Promise<{ seek(n: number): Promise<void>; write(d: string): Promise<void>; close(): Promise<void> }>;
}

/** If the user picked the vault itself, work in its "Website Usage" folder; if they picked that folder, use it. */
export async function usageDir(picked: DirHandle): Promise<DirHandle> {
  return picked.name === USAGE_FOLDER ? picked : picked.getDirectoryHandle(USAGE_FOLDER, { create: true });
}

export async function appendText(dir: DirHandle, name: string, text: string): Promise<void> {
  const fh = await dir.getFileHandle(name, { create: true });
  const size = (await fh.getFile()).size;
  const w = await fh.createWritable({ keepExistingData: true });
  await w.seek(size);
  await w.write(text);
  await w.close();
}

export async function readConfig(dir: DirHandle): Promise<UsageConfig> {
  try {
    return parseConfig(await (await (await dir.getFileHandle(CONFIG_FILE)).getFile()).text());
  } catch {
    return parseConfig(null);
  }
}

export async function writeConfig(dir: DirHandle, config: UsageConfig): Promise<UsageConfig> {
  const next = { ...config, updated: Date.now() };
  const w = await (await dir.getFileHandle(CONFIG_FILE, { create: true })).createWritable();
  await w.write(serializeConfig(next));
  await w.close();
  return next;
}
