// The project's notes, on disk. Reads and writes stay inside the project, also through links, and a write names what it
// expects to find, so a note changed a moment ago is never written over.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { isNotePath } from './paths';

export const hash = (text: string | Buffer): string => createHash('sha256').update(text).digest('hex');

export class Changed extends Error {}

export interface Notes {
  /** The paths `may` allows, sorted. */
  list(may: (path: string) => boolean): string[];
  /** Null when there is no such note. */
  read(path: string): string | null;
  /** Throws `Changed` when the note is not `expect` (null: when there is one). */
  write(path: string, text: string, expect: string | null): void;
}

/** An app's own folders hold no notes. */
const isAppSource = (rel: string) => /(^|\/)node_modules(\/|$)|^Apps\/[^/]+\/(src|build)(\/|$)/.test(rel);

export function projectNotes(root: string): Notes {
  const realRoot = fs.realpathSync(root);
  /** The file's place, refused when it is no plain note path or a link leads elsewhere. */
  const place = (rel: string): string => {
    if (!isNotePath(rel)) throw new Error(`${rel} is not a note of this project.`);
    const abs = path.join(realRoot, rel);
    let there = abs;
    while (!fs.existsSync(there)) there = path.dirname(there);
    if (fs.realpathSync(there) !== there) throw new Error(`${rel} is reached through a link.`);
    return abs;
  };
  const read = (rel: string): string | null => {
    try {
      return fs.readFileSync(place(rel), 'utf8');
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw e;
    }
  };
  return {
    list(may) {
      const out: string[] = [];
      const walk = (rel: string) => {
        for (const e of fs.readdirSync(path.join(realRoot, rel), { withFileTypes: true })) {
          const r = rel ? `${rel}/${e.name}` : e.name;
          if (e.name.startsWith('.') || isAppSource(r)) continue;
          // Links are left out: they can lead to a note the app was not given.
          if (e.isDirectory()) walk(r);
          else if (e.isFile() && isNotePath(r) && may(r)) out.push(r);
        }
      };
      walk('');
      return out.sort();
    },
    read,
    write(rel, text, expect) {
      const abs = place(rel);
      if (read(rel) !== expect) throw new Changed(`${rel} changed in the project just now.`);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      if (expect === null) return fs.writeFileSync(abs, text, { flag: 'wx' });
      const tmp = `${abs}.${process.pid}.tmp`;
      try {
        fs.writeFileSync(tmp, text);
        fs.renameSync(tmp, abs);
      } finally {
        fs.rmSync(tmp, { force: true });
      }
    },
  };
}
