// Where pictures go: the vault's `attachmentFolderPath`, or `Attachments` while nothing sets one. No app.

export const KEY = 'attachmentFolderPath';
export const FALLBACK = 'Attachments';

export interface FolderConfig {
  getConfig(key: string): unknown;
  isConfigExplicit(key: string): boolean;
}

export type Where = 'folder' | 'beside' | 'root';

/**
 * Whether anything says where attachments go: the vault's own value, or your value for every vault. Helenite's built-in
 * `/` does not count.
 */
export function isSet(vault: FolderConfig): boolean {
  if (vault.isConfigExplicit(KEY)) return true;
  const value = vault.getConfig(KEY);
  return typeof value === 'string' && value !== '' && value !== '/';
}

export function currentValue(vault: FolderConfig): string {
  return isSet(vault) ? String(vault.getConfig(KEY) ?? '/') : FALLBACK;
}

export function whereOf(value: string): Where {
  if (value === '/' || value === '') return 'root';
  return value === '.' || value.startsWith('./') ? 'beside' : 'folder';
}

/** What a typed folder name is saved as. `null`: not a folder of the vault, or nothing typed. */
export function cleanFolder(typed: string): string | null {
  const parts = typed.replace(/\\/g, '/').split('/').map((p) => p.trim()).filter((p) => p && p !== '.');
  return parts.length && !parts.includes('..') ? parts.join('/') : null;
}

/** `name`, then `name 1`, `name 2`… in `folder`, until `taken` says one is free. */
export async function freePath(folder: string, name: string, taken: (path: string) => Promise<boolean>): Promise<string> {
  const dot = name.lastIndexOf('.');
  const [base, extension] = [name.slice(0, dot), name.slice(dot)];
  let path = `${folder}/${name}`;
  for (let i = 1; await taken(path); i++) path = `${folder}/${base} ${i}${extension}`;
  return path;
}
