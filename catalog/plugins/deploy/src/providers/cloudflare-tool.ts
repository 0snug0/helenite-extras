// The `wrangler` command-line tool: who is signed in, putting a Worker online and deleting it. Read from Wrangler 4.177 and
// https://developers.cloudflare.com/workers/wrangler/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeFiles, type Files } from '../pack';
import { run, ToolError } from '../run';

export const TOOL = 'wrangler';
/** Other ways Wrangler finds a sign-in or an account. They are taken away, so it is the one shown or none. */
const OTHER_SIGN_INS = ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_API_KEY', 'CLOUDFLARE_EMAIL', 'CF_ACCOUNT_ID', 'CF_API_TOKEN', 'CF_API_KEY', 'CF_EMAIL', 'CLOUDFLARE_ENV'];
/** The runtime's behaviour the Worker was tested with. */
export const COMPATIBILITY_DATE = '2026-12-01';

function folder(): string {
  return fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'helenite-deploy-')));
}

function wrangler(args: string[], cwd: string, timeoutMs: number) {
  return run(TOOL, args, { cwd, without: OTHER_SIGN_INS, with: { WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: path.join(cwd, 'logs') }, timeoutMs });
}

/** Wrangler's own words, without its colours, log file line and advice to report a bug. */
function toolMessage(e: ToolError & { stdout?: string }): string {
  const text = `${e.message}\n${e.stdout ?? ''}`.replace(/\u001b\[[0-9;]*m/g, '');
  const errors = [...text.matchAll(/^.*\[ERROR\]\s*(.+)$/gm)].map((m) => m[1]!.trim());
  return errors.length ? errors.join(' ') : e.message;
}

export interface SignedIn {
  email: string;
  accounts: { id: string; name: string }[];
}

/** Null when Wrangler is signed out. */
export async function signedIn(): Promise<SignedIn | null> {
  const cwd = folder();
  try {
    let out: string;
    try {
      out = (await wrangler(['whoami', '--json'], cwd, 30_000)).stdout;
    } catch (e) {
      out = (e as { stdout?: string }).stdout ?? '';
      if (!out.includes('"loggedIn"')) throw e;
    }
    const said = JSON.parse(out.slice(out.indexOf('{')));
    if (!said.loggedIn) return null;
    if (typeof said.email !== 'string' || !said.email) throw new ToolError(`Wrangler did not say which email is signed in. Run: ${TOOL} login`, 'signed-out');
    return { email: said.email, accounts: Array.isArray(said.accounts) ? said.accounts : [] };
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}

export interface Worker {
  account: string;
  name: string;
  domain: string | null;
  files: Files;
  spa: boolean;
  /** An app's Worker checks who asks, on every request. A site has none: its files are for anyone. */
  app: { script: string; database: string; team: string; aud: string; code: boolean } | null;
}

/** The Worker's settings, as Wrangler reads them. */
export function config(w: Worker): Record<string, unknown> {
  return {
    name: w.name,
    account_id: w.account,
    compatibility_date: COMPATIBILITY_DATE,
    send_metrics: false,
    workers_dev: !w.domain,
    preview_urls: false,
    ...(w.domain ? { routes: [{ pattern: w.domain, custom_domain: true }] } : {}),
    assets: { directory: './public', ...(w.app ? { binding: 'ASSETS', run_worker_first: true } : {}), ...(w.spa ? { not_found_handling: 'single-page-application' } : {}) },
    ...(w.app
      ? {
          main: './worker.js',
          no_bundle: true,
          find_additional_modules: false,
          d1_databases: [{ binding: 'DB', database_name: w.name, database_id: w.app.database }],
          vars: { TEAM: w.app.team, AUD: w.app.aud, CODE: w.app.code ? '1' : '' },
        }
      : {}),
  };
}

/** Everything Wrangler needs, in a folder of its own. */
export function writeWorker(dir: string, w: Worker): void {
  fs.mkdirSync(path.join(dir, 'public'), { recursive: true });
  writeFiles(path.join(dir, 'public'), w.files);
  if (w.app) fs.writeFileSync(path.join(dir, 'worker.js'), w.app.script);
  fs.writeFileSync(path.join(dir, 'wrangler.json'), JSON.stringify(config(w), null, 2));
}

async function inFolder(fn: (dir: string) => Promise<unknown>): Promise<void> {
  const dir = folder();
  try {
    await fn(dir);
  } catch (e) {
    if (e instanceof ToolError && e.kind === 'failed') throw new ToolError(toolMessage(e));
    throw e;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

export const deployWorker = (w: Worker): Promise<void> =>
  inFolder((dir) => (writeWorker(dir, w), wrangler(['deploy', '--config', 'wrangler.json'], dir, 600_000)));

export const deleteWorker = (account: string, name: string): Promise<void> =>
  inFolder((dir) => {
    fs.writeFileSync(path.join(dir, 'wrangler.json'), JSON.stringify({ name, account_id: account, compatibility_date: COMPATIBILITY_DATE, send_metrics: false }));
    return wrangler(['delete', name, '--config', 'wrangler.json'], dir, 180_000);
  });
