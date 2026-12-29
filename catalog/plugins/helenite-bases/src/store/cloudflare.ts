// D1 over Cloudflare's web API, through the token Helenite keeps. Checked against
// https://developers.cloudflare.com/api/resources/d1 and https://developers.cloudflare.com/d1/observability/debug-d1 in
// December 2026.
import { DATABASE, type ApiRequest } from '../token';

/** Why the rows cannot be reached, so the view can say what to do. */
export type Trouble = 'offline' | 'token' | 'daily' | 'full' | 'gone' | 'other';

export class CloudError extends Error {
  constructor(readonly trouble: Trouble, message: string) {
    super(message);
  }
}

export type Send = (r: ApiRequest) => Promise<{ status: number; text: string }>;

interface Answer<T> {
  results?: T[];
  meta?: { size_after?: number };
}

const BUSY = /overloaded|reset because|transient issue|Network connection lost|starting up D1/i;

function troubleOf(status: number, codes: number[], why: string): Trouble {
  if (/daily row (read|write) limit/i.test(why)) return 'daily';
  if (/maximum (DB size|account storage)|storage limit/i.test(why)) return 'full';
  if (/no such table/i.test(why) || codes.includes(7404)) return 'gone';
  if (status === 401 || status === 403 || codes.includes(10000) || codes.includes(7403)) return 'token';
  return 'other';
}

export class Cloud {
  private database: Promise<string> | null = null;
  /** The size of the database after the last request, in bytes. */
  size = 0;

  constructor(private send: Send, private wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))) {}

  /** `again`: the request writes nothing, or writes the same when it is repeated. */
  private async ask<T>(r: ApiRequest, again: boolean): Promise<T> {
    for (let turn = 0; ; turn++) {
      let res: { status: number; text: string };
      try {
        res = await this.send(r);
      } catch (e) {
        // Helenite's own refusals are not the network's.
        const why = (e as Error).message ?? '';
        if (/Bases does not ask|valid account id|not allowed|no account|unknown account/i.test(why)) throw new CloudError('other', why);
        throw new CloudError('offline', 'Cloudflare could not be reached.');
      }
      let said: any = null;
      try {
        said = JSON.parse(res.text);
      } catch {}
      if (res.status >= 200 && res.status < 300 && said?.success === true) return said.result as T;
      const errors: any[] = Array.isArray(said?.errors) ? said.errors : [];
      const why = errors.map((e) => e.message).filter(Boolean).join(' ') || `Cloudflare answered ${res.status}.`;
      const busy = res.status === 429 || BUSY.test(why);
      if ((res.status === 429 || (busy && again)) && turn < 3) {
        await this.wait(1000 * 2 ** turn);
        continue;
      }
      throw new CloudError(troubleOf(res.status, errors.map((x) => Number(x.code)), why), busy ? 'Cloudflare is busy. Try again in a minute.' : why);
    }
  }

  /** The id of the one database. `make` creates it when the account has none. */
  private id(make: boolean): Promise<string> {
    this.database ??= (async () => {
      const all = await this.ask<{ uuid: string; name: string }[]>({ method: 'GET', path: `/d1/database?name=${DATABASE}` }, true);
      const one = all.find((d) => d.name === DATABASE);
      if (one) return one.uuid;
      if (!make) throw new CloudError('gone', 'This Cloudflare account has no online bases.');
      return (await this.ask<{ uuid: string }>({ method: 'POST', path: '/d1/database', body: { name: DATABASE } }, false)).uuid;
    })().catch((e) => {
      this.database = null;
      throw e;
    });
    return this.database;
  }

  /** Runs one statement. Its values are one JSON text, `?1`, so their types stay and D1's 100 values are never reached. */
  async query<T>(sql: string, values?: unknown, o: { make?: boolean; again?: boolean } = {}): Promise<T[]> {
    const id = await this.id(!!o.make);
    // D1 refuses a value that the statement does not use.
    const body = { sql, ...(values === undefined || !sql.includes('?1') ? {} : { params: [JSON.stringify(values)] }) };
    const [got] = await this.ask<Answer<T>[]>({ method: 'POST', path: `/d1/database/${id}/query`, body }, o.again ?? /^\s*(SELECT|PRAGMA)/i.test(sql));
    this.size = got?.meta?.size_after ?? this.size;
    return got?.results ?? [];
  }
}
