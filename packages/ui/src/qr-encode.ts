// A QR code (ISO/IEC 18004) for a text: UTF-8 bytes at error correction level M, which still reads with about 15% of it
// covered. The smallest version that holds the text is used.

/** The dark modules of a code, `rows[y][x]`, without the quiet zone. */
export type QrModules = readonly (readonly boolean[])[];

/** By version (1 to 40), for level M: the error correction bytes in each block, and the number of blocks. */
const ECC_BYTES = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];
/** Level M, as the format bits name it. */
const LEVEL = 0;

/** The most UTF-8 bytes one code holds. */
export const QR_MAX_BYTES = 2331;

/** Where the centres of the small alignment squares are, on both axes. */
function alignment(version: number): number[] {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2;
  const out = [6];
  for (let at = version * 4 + 10; out.length < count; at -= step) out.splice(1, 0, at);
  return out;
}

/** All bytes a version carries, data and error correction. */
function capacity(version: number): number {
  let modules = (16 * version + 128) * version + 64;
  if (version > 1) {
    const n = Math.floor(version / 7) + 2;
    modules -= (25 * n - 10) * n - 55;
    if (version > 6) modules -= 36;
  }
  return Math.floor(modules / 8);
}
const dataBytes = (version: number): number => capacity(version) - ECC_BYTES[version - 1]! * BLOCKS[version - 1]!;
/** The bits that say how long the text is. */
const lengthBits = (version: number): number => (version < 10 ? 8 : 16);

/** Multiplies in the field of 256 elements that Reed-Solomon codes use here. */
function times(a: number, b: number): number {
  let out = 0;
  for (let i = 7; i >= 0; i--) out = ((out << 1) ^ ((out >>> 7) * 0x11d)) ^ (((b >>> i) & 1) * a);
  return out;
}
function divisor(degree: number): number[] {
  const out = new Array<number>(degree).fill(0);
  out[degree - 1] = 1;
  for (let i = 0, root = 1; i < degree; i++, root = times(root, 2)) for (let j = 0; j < degree; j++) out[j] = times(out[j]!, root) ^ (out[j + 1] ?? 0);
  return out;
}
function remainder(data: readonly number[], by: readonly number[]): number[] {
  const out = by.map(() => 0);
  for (const b of data) {
    const factor = b ^ out.shift()!;
    out.push(0);
    by.forEach((c, i) => (out[i]! ^= times(c, factor)));
  }
  return out;
}

/** The text as bytes: how it is written, its length, itself, and filling up to what the version holds. */
function dataOf(bytes: Uint8Array, version: number): number[] {
  const bits: number[] = [];
  const add = (value: number, count: number) => {
    for (let i = count - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  add(4, 4);
  add(bytes.length, lengthBits(version));
  bytes.forEach((b) => add(b, 8));
  const room = dataBytes(version) * 8;
  add(0, Math.min(4, room - bits.length));
  add(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < room; pad ^= 0xec ^ 0x11) add(pad, 8);
  return Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((n, b) => (n << 1) | b, 0));
}

/** Splits the data into blocks, gives each its error correction, and deals them out a byte at a time. */
function withCorrection(data: readonly number[], version: number): number[] {
  const count = BLOCKS[version - 1]!;
  const ecc = ECC_BYTES[version - 1]!;
  const all = capacity(version);
  const short = count - (all % count);
  const length = Math.floor(all / count) - ecc;
  const by = divisor(ecc);
  const blocks: number[][] = [];
  for (let i = 0, at = 0; i < count; i++) {
    const end = at + length + (i < short ? 0 : 1);
    blocks.push(data.slice(at, end));
    at = end;
  }
  const checks = blocks.map((b) => remainder(b, by));
  const out: number[] = [];
  for (let i = 0; i <= length; i++) for (const b of blocks) if (i < b.length) out.push(b[i]!);
  for (let i = 0; i < ecc; i++) for (const c of checks) out.push(c[i]!);
  return out;
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** How hard a pattern is to read: long runs, blocks, what looks like a corner square, and too much of one colour. */
function penalty(m: boolean[][]): number {
  const size = m.length;
  let out = 0;
  let dark = 0;
  const line = (at: (i: number) => boolean) => {
    let text = "";
    for (let i = 0; i < size; i++) text += at(i) ? "1" : "0";
    for (const run of text.match(/0{5,}|1{5,}/g) ?? []) out += run.length - 2;
    for (const finder of ["10111010000", "00001011101"]) for (let i = text.indexOf(finder); i >= 0; i = text.indexOf(finder, i + 1)) out += 40;
  };
  for (let y = 0; y < size; y++) {
    line((x) => m[y]![x]!);
    line((x) => m[x]![y]!);
    for (let x = 0; x < size; x++) {
      const c = m[y]![x]!;
      if (c) dark++;
      if (x && y && c === m[y - 1]![x] && c === m[y]![x - 1] && c === m[y - 1]![x - 1]) out += 3;
    }
  }
  return out + Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
}

/** Bits with their own check bits behind them, as the format and the version are written. */
function checked(value: number, count: number, by: number): number {
  let rest = value;
  for (let i = 0; i < count; i++) rest = (rest << 1) ^ ((rest >>> (count - 1)) * by);
  return (value << count) | rest;
}

/** The code for `text`. Throws a RangeError for more than `QR_MAX_BYTES` bytes. */
export function qrEncode(text: string): QrModules {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > QR_MAX_BYTES) throw new RangeError(`A QR code holds at most ${QR_MAX_BYTES} bytes, and this text has ${bytes.length}.`);
  let version = 1;
  while (4 + lengthBits(version) + bytes.length * 8 > dataBytes(version) * 8) version++;

  const size = version * 4 + 17;
  const dark = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  /** What is the same for every text, so no data goes there and no mask changes it. */
  const fixed = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const set = (x: number, y: number, on: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    dark[y]![x] = on;
    fixed[y]![x] = true;
  };
  /** A square of rings around a centre; `light` are the rings left light. */
  const square = (cx: number, cy: number, reach: number, light: readonly number[]) => {
    for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) set(cx + x, cy + y, !light.includes(Math.max(Math.abs(x), Math.abs(y))));
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [x, y] of [[3, 3], [size - 4, 3], [3, size - 4]] as const) square(x, y, 4, [2, 4]);
  const at = alignment(version);
  const last = at.length - 1;
  at.forEach((x, i) => at.forEach((y, j) => {
    if (!((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0))) square(x, y, 2, [1]);
  }));
  const format = (mask: number) => {
    const bits = checked((LEVEL << 3) | mask, 10, 0x537) ^ 0x5412;
    const bit = (i: number) => ((bits >>> i) & 1) === 1;
    for (let i = 0; i < 15; i++) {
      if (i < 8) {
        set(8, i < 6 ? i : i + 1, bit(i));
        set(size - 1 - i, 8, bit(i));
      } else {
        set(i === 8 ? 7 : 14 - i, 8, bit(i));
        set(8, size - 15 + i, bit(i));
      }
    }
    set(8, size - 8, true);
  };
  format(0);
  if (version > 6) {
    const bits = checked(version, 12, 0x1f25);
    for (let i = 0; i < 18; i++) {
      const [a, b] = [size - 11 + (i % 3), Math.floor(i / 3)];
      set(a, b, ((bits >>> i) & 1) === 1);
      set(b, a, ((bits >>> i) & 1) === 1);
    }
  }

  // The bits go up and down in pairs of columns, from the right.
  const words = withCorrection(dataOf(bytes, version), version);
  let n = 0;
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right = 5;
    for (let i = 0; i < size; i++) for (const x of [right, right - 1]) {
      const y = up ? size - 1 - i : i;
      if (fixed[y]![x]) continue;
      dark[y]![x] = (((words[n >>> 3] ?? 0) >>> (7 - (n & 7))) & 1) === 1;
      n++;
    }
  }

  const flip = (mask: number) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y]![x] && MASKS[mask]!(x, y)) dark[y]![x] = !dark[y]![x];
  };
  let best = 0;
  let least = Infinity;
  for (let mask = 0; mask < MASKS.length; mask++) {
    flip(mask);
    format(mask);
    const p = penalty(dark);
    if (p < least) [best, least] = [mask, p];
    flip(mask);
  }
  flip(best);
  format(best);
  return dark;
}
