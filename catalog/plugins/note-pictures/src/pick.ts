// What to take from a paste or a drop, and what to call it. No app, so it is tested alone.

export const PICTURE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp', 'avif'];

const TYPE_EXTENSION: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/webp': 'webp',
  'image/bmp': 'bmp',
  'image/avif': 'avif',
};

/** Longest name before its extension: well inside the file system's 255 bytes, with room for a number. */
const MAX_NAME_BYTES = 180;

export interface Transfer<F> {
  files?: ArrayLike<F> | null;
  getData?(type: string): string;
}

export interface PickedFile {
  name: string;
  type: string;
}

export function pictureExtension(file: PickedFile): string | null {
  const byType = TYPE_EXTENSION[file.type];
  const dot = file.name.lastIndexOf('.');
  const byName = dot >= 0 ? file.name.slice(dot + 1).toLowerCase() : '';
  if (byType) return byName && TYPE_EXTENSION[file.type] === (byName === 'jpeg' ? 'jpg' : byName) ? byName : byType;
  return !file.type && PICTURE_EXTENSIONS.includes(byName) ? byName : null;
}

/** The picture files of a paste or a drop, in order. None when it also holds text: the text is what was meant. */
export function picturesOf<F extends PickedFile>(data: Transfer<F> | null | undefined): F[] {
  if (!data || data.getData?.('text/plain')) return [];
  return Array.from(data.files ?? []).filter((f) => pictureExtension(f) !== null);
}

const two = (n: number): string => String(n).padStart(2, '0');

export function stamp(d: Date): string {
  return `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
}

function shorten(name: string): string {
  const encoder = new TextEncoder();
  let out = '';
  let bytes = 0;
  for (const ch of name) {
    bytes += encoder.encode(ch).length;
    if (bytes > MAX_NAME_BYTES) break;
    out += ch;
  }
  return out.trim();
}

/** A pasted picture is named for the moment, as Obsidian does. A dropped one keeps its name, less what a link cannot hold. */
export function fileName(file: PickedFile, how: 'paste' | 'drop', now: Date): string {
  const extension = pictureExtension(file) ?? 'png';
  let base = '';
  if (how === 'drop') {
    const dot = file.name.lastIndexOf('.');
    const stem = dot > 0 ? file.name.slice(0, dot) : file.name;
    // eslint-disable-next-line no-control-regex
    base = shorten(stem.replace(/[\u0000-\u001f[\]#^|\\/:*?"<>]+/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+/, '').trim());
  }
  return `${base || `Pasted image ${stamp(now)}`}.${extension}`;
}
