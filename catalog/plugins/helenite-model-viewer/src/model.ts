// What a model file is, whether it is whole, the order of a folder's models and the facts line. No app runtime.
export const EXTENSIONS = ['stl', '3mf'];

/** A file over this asks before it is drawn. */
export const LARGE = 100 * 1024 * 1024;

export const isModel = (extension: string): boolean => EXTENSIONS.includes(extension.toLowerCase());

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** The entries the viewer can show, in name order. */
export function viewable<T extends { name: string; extension?: string }>(entries: readonly T[]): T[] {
  return entries.filter((f) => !!f.extension && isModel(f.extension)).sort((a, b) => collator.compare(a.name, b.name));
}

/** The index `by` steps from `index` in a list of `length`, going round at both ends. */
export function step(index: number, by: number, length: number): number {
  return (((index + by) % length) + length) % length;
}

/**
 * Whether an STL file is all there, so a file that is still being written is not drawn in part. A binary file says how
 * many triangles it holds; a text file ends with `endsolid`.
 */
export function wholeStl(data: ArrayBuffer): boolean {
  const bytes = data.byteLength;
  const count = bytes >= 84 ? new DataView(data).getUint32(80, true) : 0;
  const expected = 84 + count * 50;
  if (count > 0 && bytes === expected) return true;
  const text = new TextDecoder('latin1');
  if (/^\s*solid/.test(text.decode(data.slice(0, 256)))) return /endsolid[^\n]*\s*$/.test(text.decode(data.slice(-512)));
  // Some programs add bytes after the last triangle.
  return count > 0 && bytes > expected;
}

const UNITS: Record<string, string> = { micron: 'µm', millimeter: 'mm', centimeter: 'cm', inch: 'in', foot: 'ft', meter: 'm' };

/** The unit a 3MF model's XML names, as written after a size. A file that names none is in millimetres. */
export function unitOf(modelXml: string): string {
  const unit = /<(?:\w+:)?model\b[^>]*?\sunit\s*=\s*["']([a-z]+)["']/.exec(modelXml)?.[1] ?? 'millimeter';
  return UNITS[unit] ?? 'mm';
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

/** Width, depth and height, with enough digits for the unit: a tenth of a millimetre, a hundredth of an inch. */
export function formatDimensions(size: readonly [number, number, number], unit: string): string {
  const coarse = unit === 'in' || unit === 'ft' || unit === 'm' || unit === 'cm';
  const one = (n: number) => n.toLocaleString('en', { maximumFractionDigits: n >= 100 ? 0 : coarse ? 2 : 1 });
  return `${size.map(one).join(' × ')} ${unit}`;
}

export interface Fact {
  text: string;
  /** Left out in a narrow pane. */
  wide?: boolean;
  hint?: string;
}

export interface Shape {
  size: [number, number, number];
  unit: string;
  triangles: number;
}

export function facts(o: { extension: string; shape?: Shape; bytes: number; index: number; count: number }): Fact[] {
  const out: Fact[] = [{ text: o.extension.toUpperCase() }];
  if (o.shape) {
    out.push({ text: formatDimensions(o.shape.size, o.shape.unit), hint: 'Width × depth × height' });
    out.push({ text: `${o.shape.triangles.toLocaleString('en')} ${o.shape.triangles === 1 ? 'triangle' : 'triangles'}`, wide: true });
  }
  out.push({ text: formatSize(o.bytes) });
  if (o.index >= 0 && o.count > 1) out.push({ text: `${o.index + 1} of ${o.count}` });
  return out;
}
