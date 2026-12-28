// A zip file of the page files, for a host that takes one. The format is PKWARE's APPNOTE: no dates, no folders.
import { deflateRawSync } from 'node:zlib';
import type { Files } from './pack';

const TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (bytes: Buffer): number => {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** Little-endian fields, each [bytes, value]. */
function record(...fields: [2 | 4, number][]): Buffer {
  const out = Buffer.alloc(fields.reduce((n, f) => n + f[0], 0));
  let at = 0;
  for (const [size, value] of fields) at = size === 2 ? out.writeUInt16LE(value, at) : out.writeUInt32LE(value, at);
  return out;
}

/** Names are relative to the zip's root, with forward slashes. */
export function zip(files: Files): Buffer {
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let offset = 0;
  for (const [path, bytes] of files) {
    const name = Buffer.from(path);
    const data = deflateRawSync(bytes);
    // Version 2.0, names in UTF-8, deflate, 1 January 1980.
    const common: [2 | 4, number][] = [[2, 20], [2, 0x800], [2, 8], [2, 0], [2, 33], [4, crc32(bytes)], [4, data.length], [4, bytes.length], [2, name.length], [2, 0]];
    const local = Buffer.concat([record([4, 0x04034b50], ...common), name, data]);
    index.push(Buffer.concat([record([4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]), name]));
    parts.push(local);
    offset += local.length;
  }
  const directory = Buffer.concat(index);
  const end = record([4, 0x06054b50], [2, 0], [2, 0], [2, files.size], [2, files.size], [4, directory.length], [4, offset], [2, 0]);
  return Buffer.concat([...parts, directory, end]);
}
