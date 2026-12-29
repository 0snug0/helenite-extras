// The last rows read of each online base, kept on this computer to show while Cloudflare cannot be reached. Never the token.
import type { Row } from './rows';

export interface Kept {
  at: number;
  rows: Row[];
  matching: number;
}
export interface Cache {
  get(table: string): Promise<Kept | null>;
  put(table: string, kept: Kept): Promise<void>;
  remove(table: string): Promise<void>;
}

const NAME = 'helenite-bases';
const STORE = 'rows';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => void r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  // Without a place to keep them the rows are only not there while offline.
  try {
    const db = await open();
    try {
      return await new Promise<T>((resolve, reject) => {
        const r = fn(db.transaction(STORE, mode).objectStore(STORE));
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    } finally {
      db.close();
    }
  } catch (e) {
    console.debug('Bases: the last rows could not be kept or read.', e);
    return null;
  }
}

export const deviceCache: Cache = {
  get: async (table) => ((await run<Kept | undefined>('readonly', (s) => s.get(table))) ?? null),
  put: async (table, kept) => void (await run('readwrite', (s) => s.put(kept, table))),
  remove: async (table) => void (await run('readwrite', (s) => s.delete(table))),
};
