// The kinds the viewer opens, the order of a folder's files and the facts line. No app runtime.
export type Kind = 'image' | 'video' | 'audio';

const EXTENSIONS: Record<Kind, string[]> = {
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'],
  video: ['mp4', 'webm', 'mov', 'm4v'],
  audio: ['mp3', 'wav', 'm4a', 'ogg', 'flac'],
};

export const ALL_EXTENSIONS: string[] = Object.values(EXTENSIONS).flat();

export function kindOf(extension: string): Kind | null {
  const e = extension.toLowerCase();
  return (Object.keys(EXTENSIONS) as Kind[]).find((k) => EXTENSIONS[k].includes(e)) ?? null;
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** The entries the viewer can show, in name order. Folders have no extension and are dropped. */
export function viewable<T extends { name: string; extension?: string }>(entries: readonly T[]): T[] {
  return entries.filter((f) => !!f.extension && kindOf(f.extension) !== null).sort((a, b) => collator.compare(a.name, b.name));
}

/** The index `by` steps from `index` in a list of `length`, going round at both ends. */
export function step(index: number, by: number, length: number): number {
  return (((index + by) % length) + length) % length;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let n = bytes / 1024;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n < 10 ? Math.round(n * 10) / 10 : Math.round(n)} ${units[i]}`;
}

export function facts(o: { extension: string; width?: number; height?: number; bytes: number; index: number; count: number }): string[] {
  const out = [o.extension.toUpperCase()];
  if (o.width && o.height) out.push(`${o.width} × ${o.height}`);
  out.push(formatSize(o.bytes));
  if (o.index >= 0 && o.count > 1) out.push(`${o.index + 1} of ${o.count}`);
  return out;
}
