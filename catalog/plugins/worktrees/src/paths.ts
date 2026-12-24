// Comparing folders.
import { realpathSync } from 'fs';
import { sep } from 'path';

export const within = (path: string, folder: string) => path === folder || path.startsWith(folder + sep);

/** The path with its links resolved, as lsof reports paths; git keeps the one it was given. */
export function real(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}
