// Opens the local store and the settings.
import { mail } from 'helenite';
import type { FileSystemAdapter } from 'obsidian';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type PrivateMailPlugin from '../main';
import { Mailbox } from './mailbox';
import { toSettings } from './settings';

export async function setup(plugin: PrivateMailPlugin): Promise<void> {
  plugin.mailSettings = toSettings(await plugin.loadData());
  const vault = plugin.app.vault as typeof plugin.app.vault & { userRoot?: string };
  const base = (vault.adapter as FileSystemAdapter).getBasePath();
  const mailbox = new Mailbox({ userRoot: vault.userRoot || join(homedir(), '.helenite'), base, configDir: vault.configDir }, mail);
  plugin.mailbox = mailbox;
  plugin.register(() => mailbox.close());
}
