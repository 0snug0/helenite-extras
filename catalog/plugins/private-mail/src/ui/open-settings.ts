// Opens a page of Helenite's Settings.
import type PrivateMailPlugin from '../main';

export const PUBLISHING = 'core-publish';
export const ACCOUNTS = 'accounts';

export function openSettings(plugin: PrivateMailPlugin, page: string): void {
  const { setting } = plugin.app as unknown as { setting?: { open(): void; openTabById(id: string): unknown } };
  setting?.open();
  setting?.openTabById(page);
}
