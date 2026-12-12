// Reads the per-vault override file `<configDir>/github.json`.
import type { App } from 'obsidian';
import { overridePath } from './settings';

/** The file's parsed JSON, or null when it is missing or not valid JSON. */
export async function readVaultFile(app: App): Promise<unknown> {
  const path = overridePath(app.vault.configDir);
  try {
    if (!(await app.vault.adapter.exists(path))) return null;
    return JSON.parse(await app.vault.adapter.read(path));
  } catch {
    return null;
  }
}

/** Writes the per-vault override file; an empty object removes it so the vault falls back to the global defaults. */
export async function writeVaultFile(app: App, data: Record<string, unknown>): Promise<void> {
  const path = overridePath(app.vault.configDir);
  if (Object.keys(data).length === 0) {
    if (await app.vault.adapter.exists(path)) await app.vault.adapter.remove(path);
    return;
  }
  await app.vault.adapter.write(path, JSON.stringify(data, null, 2));
}
