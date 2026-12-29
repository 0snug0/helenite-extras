// The plugins the Community Hub has published, read at most once an hour. Nothing is sent but the request.
import type { PublishedPlugin } from './match';

export const INDEX_URL = 'https://0snug0.github.io/helenite-extras/index.json';
export const HOUR = 3_600_000;

/** The plugins in an index, or null when it is not shaped like one. */
export function pluginsOf(index: unknown): PublishedPlugin[] | null {
  const entries = (index as { entries?: unknown } | null)?.entries;
  if (!Array.isArray(entries)) return null;
  return entries.flatMap((e) => {
    const { id, name, kind } = (e ?? {}) as { id?: unknown; name?: unknown; kind?: unknown };
    // The id names a folder on disk, so only a plain one is taken.
    return kind === 'plugin' && typeof id === 'string' && /^[a-z0-9][a-z0-9._-]*$/i.test(id) && typeof name === 'string' && name ? [{ id, name }] : [];
  });
}

export class Published {
  /** Null until a read succeeds; a later failure keeps what was read. */
  plugins: PublishedPlugin[] | null = null;
  private tried = -Infinity;

  constructor(private get: (url: string) => Promise<unknown>, private changed: () => void) {}

  /** Reads the index unless it was tried within the hour. */
  async want(now: number): Promise<void> {
    if (now - this.tried < HOUR) return;
    this.tried = now;
    try {
      const plugins = pluginsOf(await this.get(INDEX_URL));
      if (!plugins) return;
      this.plugins = plugins;
      this.changed();
    } catch {
      // Offline: the steps look as they do without it.
    }
  }
}
