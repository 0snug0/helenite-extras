// Appends to the vault folder through a directory handle from the browser's folder picker (File System Access).
import { CONFIG_FILE, USAGE_FOLDER, parseConfig, serializeConfig, type UsageConfig } from '@helenite/usage-schema';

/** The slice of FileSystemDirectoryHandle that is used. */
export interface DirHandle {
  name: string;
  queryPermission?(o: { mode: 'readwrite' }): Promise<string>;
  requestPermission?(o: { mode: 'readwrite' }): Promise<string>;
  getFileHandle(name: string, o?: { create?: boolean }): Promise<FileHandleLike>;
  getDirectoryHandle(name: string, o?: { create?: boolean }): Promise<DirHandle>;
  removeEntry?(name: string): Promise<void>;
  values?(): AsyncIterable<{ kind: string; name: string }>;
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

/** Replaces (or creates) a file inside a sub-folder, such as `learning/<domain>.samples.json`. */
export async function writeIn(dir: DirHandle, folder: string, name: string, text: string): Promise<void> {
  const sub = await dir.getDirectoryHandle(folder, { create: true });
  const w = await (await sub.getFileHandle(name, { create: true })).createWritable();
  await w.write(text);
  await w.close();
}

export async function readIn(dir: DirHandle, folder: string, name: string): Promise<string | null> {
  try {
    return await (await (await (await dir.getDirectoryHandle(folder)).getFileHandle(name)).getFile()).text();
  } catch {
    return null;
  }
}

export async function removeIn(dir: DirHandle, folder: string, name: string): Promise<void> {
  try {
    await (await dir.getDirectoryHandle(folder)).removeEntry?.(name);
  } catch {
    // Already gone.
  }
}

/** The file names in a sub-folder; empty when it does not exist. */
export async function namesIn(dir: DirHandle, folder: string): Promise<string[]> {
  const out: string[] = [];
  try {
    const sub = await dir.getDirectoryHandle(folder);
    for await (const e of sub.values?.() ?? []) if (e.kind === 'file') out.push(e.name);
  } catch {
    // No such folder yet.
  }
  return out;
}
