// Other plugins this one works with, and waiting for them after a start: mail is fetched before they are up.
import type PrivateMailPlugin from './main';

const START_MS = 30_000;

export const otherPlugin = (plugin: PrivateMailPlugin, id: string): unknown =>
  (plugin.app as unknown as { plugins?: { getPlugin(id: string): unknown } }).plugins?.getPlugin(id) ?? null;

export const hasClaude = (plugin: PrivateMailPlugin): boolean =>
  !!(otherPlugin(plugin, 'core-terminal') as { harnesses?: { get(id: string): unknown } } | null)?.harnesses?.get('claude');

/** Resolves when `up` says yes, or after 30 seconds: what is missing then is missing. */
export function whenUp(plugin: PrivateMailPlugin, up: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    plugin.app.workspace.onLayoutReady(() => {
      if (up()) return resolve();
      const until = Date.now() + START_MS;
      const timer = window.setInterval(() => {
        if (!up() && Date.now() < until) return;
        window.clearInterval(timer);
        resolve();
      }, 500);
      plugin.registerInterval(timer);
    });
  });
}
