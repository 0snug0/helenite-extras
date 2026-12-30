// What the record of an app with its own Worker says of its things in Cloudflare: `made` has `worker`, `d1:<name>` and
// `r2:<name>`, each `made` by this plugin or `found` there.
import type { Online } from './types';

export const MADE = 'made';
export const FOUND = 'found';
const KINDS: Record<string, string> = { d1: 'database', r2: 'file storage' };

/** Its databases and file storage, which outlive the Worker. */
export const holds = (o: Online): { key: string; what: string; name: string; made: boolean }[] =>
  Object.entries(o.made).flatMap(([key, how]) => {
    const [, kind, name] = /^(d1|r2):(.+)$/.exec(key) ?? [];
    return kind ? [{ key, what: KINDS[kind]!, name: name!, made: how === MADE }] : [];
  });

/** Its Worker is not this plugin's to delete: nothing was put online, and it was there before or was never looked for. */
export const notOurs = (o: Online): boolean => o.source.kind === 'worker' && o.at === undefined && o.made.worker !== MADE;
/** The same, and a Worker is known to be online. */
export const waitsForTakeOver = (o: Online): boolean => notOurs(o) && o.made.worker === FOUND;
