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
