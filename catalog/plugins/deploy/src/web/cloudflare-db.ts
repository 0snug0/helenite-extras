// WebDb over the app's own Worker (cloudflare-worker.ts), which decides what is allowed; this only asks.
import { mayRead } from '../paths';
import { PREFIX } from './cloudflare-schema';
import type { WebConfig, WebDb, WebNote } from './db';

const SIGNED_OUT = 'Your sign-in has ended. Load the page again.';

export function workerDb(): WebDb {
  const ask = async (what: string, method = 'GET', body?: unknown): Promise<any> => {
    // Without a sign-in, Access sends every request to its own page on another site.
    const res = await fetch(`${PREFIX}${what}`, { method, redirect: 'manual', cache: 'no-store', ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
    if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) throw Object.assign(new Error(SIGNED_OUT), { code: 'signed-out' });
    if (!res.ok) throw Object.assign(new Error((await res.text()) || `The app's server answered ${res.status}.`), { code: res.status === 409 ? 'conflict' : res.status === 403 ? 'denied' : 'error' });
    return res.json();
  };
  let config: Promise<WebConfig> | null = null;
  const readConfig = () =>
    (config ??= ask('app').catch((e) => {
      config = null;
      throw e;
    }));
  return {
    config: readConfig,
    notes: () => ask('notes') as Promise<WebNote[]>,
    async change(path, change) {
      // A path the app may write but not read: the Worker would refuse to say what is there.
      if (!mayRead((await readConfig()).read, path)) return void (await ask('note', 'PUT', { path, text: await change(null) }));
      for (let turn = 0; ; turn++) {
        const now = await ask(`note?path=${encodeURIComponent(path)}`);
        try {
          return void (await ask('note', 'PUT', { path, text: await change(now.text), version: now.version }));
        } catch (e) {
          // Someone else saved it in between: again, over their text. `change` throws its own conflicts.
          if ((e as { code?: string }).code !== 'conflict' || (e as Error).message !== 'The note changed.' || turn >= 4) throw e;
        }
      }
    },
    stored: () => ask('store'),
    store: async (key, value) => void (await ask('store', 'PUT', { key, value })),
    unstore: async (key) => void (await ask('store', 'DELETE', { key })),
  };
}
