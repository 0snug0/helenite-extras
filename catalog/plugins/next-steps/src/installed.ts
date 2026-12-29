// How a plugin stands here, and the call that opens Community plugins on it. Helenite's internals: each one is guarded.
import fs from 'node:fs';
import path from 'node:path';

export interface Standing {
  installed: boolean;
  /** Running in this window. */
  on: boolean;
  /** When Community plugins installed it; absent for a copy put there by hand. */
  installedAt?: number;
}

export interface Roots {
  userRoot?: string;
  basePath?: string;
  configDir: string;
}

const RECORD = '.helenite-install.json';

/** The record of the copy that runs: the project's own before the one in your folder. */
function recordOf(id: string, roots: Roots): { installedAt?: number } | null {
  const dirs = [
    roots.basePath && path.join(roots.basePath, roots.configDir, 'plugins', id),
    roots.userRoot && path.join(roots.userRoot, 'plugins', id),
  ];
  for (const dir of dirs) {
    if (!dir) continue;
    try {
      const record = JSON.parse(fs.readFileSync(path.join(dir, RECORD), 'utf8')) as { installedAt?: unknown };
      const at = Date.parse(String(record?.installedAt));
      return Number.isFinite(at) ? { installedAt: at } : {};
    } catch {
      // No record here.
    }
  }
  return null;
}

export function standingOf(app: unknown, id: string): Standing {
  const a = app as any;
  const roots: Roots = { userRoot: a.vault?.userRoot, basePath: a.vault?.adapter?.getBasePath?.(), configDir: a.vault?.configDir ?? '' };
  const record = recordOf(id, roots);
  const on = !!a.plugins?.getPlugin?.(id);
  return { installed: on || !!record || !!a.plugins?.manifests?.[id], on, ...record };
}

/** Null when Community plugins is off, or an older Helenite that cannot open on one item. */
export function listingOpener(getPlugin: (id: string) => unknown): ((id: string, doc: Document) => void) | null {
  const browser = getPlugin('core-plugin-browser') as { openListing?(kind: 'plugin', id: string, doc?: Document): unknown } | null | undefined;
  if (typeof browser?.openListing !== 'function') return null;
  return (id, doc) => void browser.openListing!('plugin', id, doc);
}
