// The `digest` table.
import type { MailStore } from '../../store/db';
import type { Pick, Picked } from './job';

export interface Digest extends Picked {
  at: number;
  /** Every newsletter it was picked from. */
  covers: string[];
}

/** Older ones are about days that are long read. */
const KEPT = 30;

/** Newest first. */
export const digests = (store: MailStore): Digest[] =>
  (store.db.prepare('SELECT at, picks, reason, covers FROM digest ORDER BY id DESC').all() as Record<string, any>[]).map((r) => ({
    at: r.at, picks: JSON.parse(r.picks) as Pick[], reason: r.reason, covers: JSON.parse(r.covers) as string[],
  }));

export function saveDigest(store: MailStore, { at, picks, reason, covers }: Digest): void {
  store.transaction(() => {
    store.db.prepare('INSERT INTO digest (at, picks, reason, covers) VALUES (?, ?, ?, ?)').run(at, JSON.stringify(picks), reason, JSON.stringify(covers));
    store.db.prepare('DELETE FROM digest WHERE id NOT IN (SELECT id FROM digest ORDER BY id DESC LIMIT ?)').run(KEPT);
  });
  store.changed();
}
