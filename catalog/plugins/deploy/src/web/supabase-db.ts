// WebDb over Supabase's Data API. The tables' rules (providers/supabase-schema.ts) decide what is allowed; this only asks.
import { mayRead } from '../paths';
import type { WebConfig, WebDb } from './db';

export interface SupabaseAccess {
  url: string;
  key: string;
  app: string;
  /** The person's sign-in, or null once it has ended. */
  token(): Promise<string | null>;
}
const PAGE = 100;

export function supabaseDb({ url, key, app, token }: SupabaseAccess): WebDb {
  const ask = async (what: string, body?: unknown): Promise<any> => {
    const mine = await token();
    if (!mine) throw Object.assign(new Error('Your sign-in has ended. Load the page again.'), { code: 'signed-out' });
    const res = await fetch(`${url}/rest/v1/${what}`, {
      cache: 'no-store',
      headers: { apikey: key, authorization: `Bearer ${mine}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
    });
    if (res.ok) return res.status === 204 ? undefined : res.json();
    const said = await res.json().catch(() => ({}));
    throw Object.assign(new Error(said.message ?? `The app's data answered ${res.status}.`), { code: said.code === '42501' ? 'denied' : res.status === 401 ? 'signed-out' : 'error' });
  };
  const of = `app=eq.${encodeURIComponent(app)}`;
  /** Every row, by name: Supabase gives a limited number at once, which the project sets. */
  const all = async (table: string, by: string, columns: string): Promise<any[]> => {
    const rows: any[] = [];
    for (;;) {
      const after = rows.length ? `&${by}=gt.${encodeURIComponent(rows[rows.length - 1][by])}` : '';
      const more = await ask(`${table}?${of}&select=${columns}&order=${by}.asc&limit=${PAGE}${after}`);
      if (!more.length) return rows;
      rows.push(...more);
    }
  };
  let config: Promise<WebConfig> | null = null;
  const readConfig = () =>
    (config ??= ask(`helenite_apps?${of}&select=name,settings,read,write`)
      .then((rows) => {
        // The rules show the app only to the people on its list.
        if (!rows.length) throw Object.assign(new Error('You are not on the list of people who can open this app.'), { code: 'denied' });
        return rows[0] as WebConfig;
      })
      .catch((e) => {
        config = null;
        throw e;
      }));
  const write = (path: string, text: string, version: string | null): Promise<boolean> => ask('rpc/helenite_write_note', { app_id: app, note_path: path, note_text: text, note_version: version });
  return {
    config: readConfig,
    notes: async () => (await all('helenite_notes', 'path', 'path,text,changed')).map((n) => ({ path: n.path, text: n.text, mtime: Date.parse(n.changed) })),
    async change(path, change) {
      // A path the app may write but not read: the rules would not say what is there.
      if (!mayRead((await readConfig()).read, path)) return void (await write(path, await change(null), null));
      for (let turn = 0; ; turn++) {
        const [now] = await ask(`helenite_notes?${of}&path=eq.${encodeURIComponent(path)}&select=text,version`);
        if (await write(path, await change(now ? now.text : null), now?.version ?? null)) return;
        // Someone else saved it in between: again, over their text.
        if (turn >= 4) throw Object.assign(new Error('The note changed.'), { code: 'conflict' });
      }
    },
    stored: async () => Object.fromEntries((await all('helenite_store', 'name', 'name,value')).map((d) => [d.name, JSON.parse(d.value)])),
    store: async (item, value) => void (await ask('rpc/helenite_save', { app_id: app, item, item_value: JSON.stringify(value ?? null) })),
    unstore: async (item) => void (await ask('rpc/helenite_forget', { app_id: app, item })),
  };
}
