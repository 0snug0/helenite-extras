// What an account used today of Cloudflare's free limits. Cloudflare's statistics are asked with Wrangler's own sign-in,
// which can do all that Wrangler can: it is held for one request that only reads, and is never saved, logged or shown.
// https://developers.cloudflare.com/analytics/graphql-api/
import fs from 'node:fs';
import { ToolError, workFolder } from '../run';
import type { Services } from '../services';
import { holds } from './cloudflare-made';
import { Things, TOOL, wrangler } from './cloudflare-tool';
import type { DayUse, Used } from './types';

const STATISTICS = 'https://api.cloudflare.com/client/v4/graphql';
const QUERY = `query ($account: String!, $day: Date!, $from: Time!) {
  viewer { accounts(filter: { accountTag: $account }) {
    databases: d1AnalyticsAdaptiveGroups(limit: 10000, filter: { date: $day }) { sum { rowsRead rowsWritten } dimensions { databaseId } }
    workers: workersInvocationsAdaptive(limit: 10000, filter: { datetime_geq: $from }) { sum { requests } dimensions { scriptName } }
  } }
}`;
const LOGIN = `${TOOL} login`;

/** Every failure is told in this plugin's words: what Wrangler printed could hold the sign-in. */
async function signIn(): Promise<string> {
  const cwd = workFolder();
  try {
    const { stdout } = await wrangler(['auth', 'token', '--json'], cwd, 30_000, { WRANGLER_WRITE_LOGS: 'false' });
    const token = JSON.parse(stdout.slice(stdout.indexOf('{'))).token;
    if (typeof token === 'string' && token) return token;
  } catch (e) {
    const { kind, message } = e as ToolError;
    if (kind === 'missing') throw new ToolError(message, 'missing');
    if (/Not logged in/i.test(message)) throw new ToolError(`Wrangler is signed out. Run: ${LOGIN}`, 'signed-out');
    if (/Unknown argument/i.test(message)) throw new ToolError('Wrangler is too old to read the use. Run: npm install -g wrangler@latest');
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
  throw new ToolError(`Wrangler did not give its sign-in. Run: ${LOGIN}`);
}

const count = (n: unknown): number => (typeof n === 'number' && n > 0 ? n : 0);

export function cloudflareUsage(services: Services): DayUse {
  /** Databases' names by id, and '' for one that is deleted. */
  const names = new Map<string, string>();

  async function ask(account: string, day: string): Promise<any> {
    const token = await signIn();
    const got = await services.post(STATISTICS, { authorization: `Bearer ${token}` }, { query: QUERY, variables: { account, day, from: `${day}T00:00:00Z` } }).catch(() => {
      throw new ToolError('Cloudflare could not be reached.');
    });
    let body: any;
    try {
      body = JSON.parse(got.text);
    } catch {}
    const found = body?.data?.viewer?.accounts?.[0];
    if (found && Array.isArray(found.databases) && Array.isArray(found.workers)) return found;
    if (got.status === 401 || got.status === 403 || got.status === 400) throw new ToolError(`Cloudflare did not take Wrangler’s sign-in. Run: ${LOGIN}`);
    if (body?.errors?.[0]?.extensions?.code === 'authz' || body?.data) throw new ToolError(`Wrangler’s sign-in does not reach this Cloudflare account. Sign in to that one with: ${LOGIN}`);
    throw new ToolError(`Cloudflare did not give its statistics (${got.status}).`);
  }

  return {
    plan: 'Workers plan',
    limits: [
      { id: 'rows-written', title: 'Rows written', label: 'Row writes', free: 100_000 },
      { id: 'rows-read', title: 'Rows read', label: 'Row reads', free: 5_000_000 },
      { id: 'requests', title: 'Requests to Workers', label: 'Worker requests', free: 100_000 },
    ],

    async read(account, day) {
      const { databases, workers } = await ask(account, day);
      const ids: string[] = databases.map((d: any) => String(d.dimensions?.databaseId ?? ''));
      if (ids.some((id) => !names.has(id))) {
        // Without the names the numbers still count.
        const all = await new Things(account, 'helenite-deploy').databases().catch(() => null);
        for (const [name, id] of all ?? []) names.set(id, name);
        if (all) for (const id of ids) if (!names.has(id)) names.set(id, '');
      }
      const out: Used[] = [];
      databases.forEach((d: any, i: number) => {
        const name = names.get(ids[i]!) ?? '';
        const part = name ? `d1:${name}` : '';
        out.push({ limit: 'rows-written', part, name: name || 'another database', used: count(d.sum?.rowsWritten) });
        out.push({ limit: 'rows-read', part, name: name || 'another database', used: count(d.sum?.rowsRead) });
      });
      for (const w of workers) {
        const name = String(w.dimensions?.scriptName ?? '');
        out.push({ limit: 'requests', part: name ? `worker:${name}` : '', name: name || 'another Worker', used: count(w.sum?.requests) });
      }
      return out.filter((u) => u.used > 0);
    },

    parts(o, databases) {
      const own = o.source.kind === 'worker' ? holds(o).filter((h) => h.key.startsWith('d1:')).map((h) => h.key) : [`d1:${o.id}`];
      // The app's own database, when Deploy moved it into the same account.
      const moved = databases.filter((d) => d.host === 'cloudflare' && d.app === o.source.id && d.project === o.project).flatMap((d) => [`d1:${d.name}`, `worker:${d.name}`]);
      return [`worker:${o.id}`, ...own, ...moved];
    },
  };
}
