// What a picked file is written as.

/** Letters, numbers and the marks an agent reads as part of a path. Anything else, such as a space, needs quotes. */
const PLAIN = /^[\p{L}\p{M}\p{N}_./@+~-]+$/u;

/**
 * The path from the folder a session works in. `folder` is that folder from the vault's, empty for the vault's own. A
 * file outside it gets its full path, from `root`, the vault's folder on disk.
 */
export function fromFolder(path: string, folder: string, root: string): string {
  if (!folder) return path;
  const inside = path.startsWith(`${folder}/`) ? path.slice(folder.length + 1) : '';
  return inside || `${root.replace(/\/$/, '')}/${path}`;
}

/** `@path`, in quotes when the agent could not tell where it ends. */
export const written = (path: string): string => (PLAIN.test(path) || path.includes('"') ? `@${path}` : `@"${path}"`);
