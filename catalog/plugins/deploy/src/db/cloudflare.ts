// An app's database in Cloudflare: a D1 database, and a Worker in front of it. Wrangler's own sign-in is enough.
import script from 'page:db-worker.js';
import { COMPATIBILITY_DATE, deleteWorker, signedIn, Things } from '../providers/cloudflare-tool';
import { LOCATION } from '../providers/cloudflare-session';
import { ToolError } from '../run';
import { nameOf, taken, type DbHost, type Hosted } from './host';
import { keyList } from './keys';

/** https://developers.cloudflare.com/d1/platform/pricing/ and /limits/, read 30 December 2026. */
const FREE = { written: 100_000, bytes: 500_000_000 };
const n = (x: number) => x.toLocaleString('en');

export const settings = (h: Hosted, database: string) => ({
  name: h.name,
  account_id: h.project,
  compatibility_date: COMPATIBILITY_DATE,
  send_metrics: false,
  workers_dev: true,
  preview_urls: false,
  main: './worker.js',
  no_bundle: true,
  find_additional_modules: false,
  d1_databases: [{ binding: 'DB', database_name: h.name, database_id: database }],
  vars: { APP: h.app },
});

/** The tool, signed in as who made it. */
async function things(h: Hosted): Promise<Things> {
  const who = await signedIn();
  if (!who) throw new ToolError('Wrangler is signed out. Run wrangler login in a terminal.', 'signed-out');
  if (!who.accounts.some((a) => a.id === h.project)) throw new ToolError(`Wrangler is signed in as ${who.email}, which does not reach the Cloudflare account ${h.name} is in. Sign in to that one with: wrangler login`);
  return new Things(h.project, h.name);
}

export const cloudflareDb: DbHost = {
  id: 'cloudflare',
  name: 'Cloudflare',
  async state() {
    try {
      const who = await signedIn();
      return who ? { state: 'ready', account: who.email } : { state: 'signed-out', message: 'Run wrangler login in a terminal.' };
    } catch (e) {
      return { state: e instanceof ToolError ? e.kind : 'failed', message: (e as Error).message };
    }
  },
  place: { label: 'Account', hint: 'The Cloudflare account to use' },
  places: async () => (await signedIn())?.accounts ?? [],
  free: 'Free: 500 MB a database, and 100,000 rows written a day. Past that it stops until the next day and costs nothing. Paid from $5 a month.',
  costs: (written) => [
    { key: 'Now', value: '$0 on the free plan' },
    { key: 'Free limits', value: '500 MB a database, 10 databases, 5 million rows read and 100,000 written a day' },
    { key: 'This move', value: `About ${n(written)} of today’s 100,000 rows written` },
    { key: 'Past the limits', value: 'The database stops until the next day, unless you are on the paid plan, from $5 a month' },
  ],
  tooMuch: (written, bytes) =>
    bytes > FREE.bytes ? 'This database is over 500 MB, which the free plan does not hold. The move works only on the paid plan.'
    : written > FREE.written ? `The move writes about ${n(written)} rows, and the free plan allows ${n(FREE.written)} a day. It works only on the paid plan.` : null,
  // An index counts as a row of its own, and the one behind every id does too. Each row is then in the change count.
  written: (tables) => tables.reduce((sum, t) => sum + t.rows * (2 + t.indexes), 0),
  creates: (name) => [`Database ${name} (D1)`, `Worker ${name}, which lets in only the devices you name`],

  async look(h) {
    const t = await things(h);
    if (!h.made.database && (await t.databases()).has(h.name)) throw new ToolError(taken('database', h.name, 'This Cloudflare account'));
    if (!h.made.worker && (await t.secrets()) !== null) throw new ToolError(taken('Worker', h.name, 'This Cloudflare account'));
  },
  async make(h, saved) {
    const t = await things(h);
    let id = (await t.databases()).get(h.name);
    if (!id) {
      // Noted first: a try that is stopped here must know it as its own.
      h.made.database = 'yes';
      await saved();
      await t.makeDatabase(h.name, LOCATION());
      id = (await t.databases()).get(h.name);
      if (!id) throw new ToolError(`Cloudflare does not show the new database ${h.name} yet. Try again in a minute.`);
    }
    h.made.worker = 'yes';
    await saved();
    h.address = await t.deploy(settings(h, id), new Map([['worker.js', Buffer.from(script)]]));
    await saved();
  },
  setKeys: async (h) => (await things(h)).setSecret('KEYS', keyList(h.keys)),
  async remove(h, saved) {
    const t = await things(h);
    if (h.made.worker) {
      if ((await t.secrets()) !== null) await deleteWorker(h.project, h.name);
      delete h.made.worker;
      await saved();
    }
    if (h.made.database) {
      if ((await t.databases()).has(h.name)) await t.deleteDatabase(h.name);
      delete h.made.database;
      await saved();
    }
  },
  page: (h) => `https://dash.cloudflare.com/${h.project}/workers/services/view/${h.name}/production`,
  // D1 keeps a value of 2 MB, and a row goes in as part of one.
  limits: { rowBytes: 1_900_000, strict: false },
};
export { nameOf };
