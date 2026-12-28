// One scanned file: its size, hash and text. Both readers (local.mjs, github.mjs) make these.
import { createHash } from 'node:crypto';
import { MAX_FILE_BYTES } from '../../packages/registry/src/index.js';

/** The README the Hub shows: markdown, at the top of the item's folder or repository. */
export const README = /^readme\.md$/i;

/** `bytes` is null for a file too big to read: its size alone fails it. */
export function scanned(name, bytes, size = bytes?.length ?? 0) {
  if (!bytes || size > MAX_FILE_BYTES) return { name, size, text: null };
  return { name, size, sha256: createHash('sha256').update(bytes).digest('hex'), text: bytes.includes(0) ? null : bytes.toString('utf8') };
}
