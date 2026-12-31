// The `wrangler` command-line tool: who is signed in, putting a Worker online and deleting it. Read from Wrangler 4.177 and
// https://developers.cloudflare.com/workers/wrangler/.
import fs from 'node:fs';
import path from 'node:path';
import { writeFiles, type Files } from '../pack';
import { run, ToolError, workFolder } from '../run';

export const TOOL = 'wrangler';
/** Other ways Wrangler finds a sign-in or an account. They are taken away, so it is the one shown or none. */
export const OTHER_SIGN_INS = ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_API_KEY', 'CLOUDFLARE_EMAIL', 'CF_ACCOUNT_ID', 'CF_API_TOKEN', 'CF_API_KEY', 'CF_EMAIL', 'CLOUDFLARE_ENV'];
/** The runtime's behaviour the Worker was tested with. */
export const COMPATIBILITY_DATE = '2026-12-01';

export function wrangler(args: string[], cwd: string, timeoutMs: number, more: Record<string, string> = {}, input?: string) {
  return run(TOOL, args, { cwd, without: OTHER_SIGN_INS, with: { WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: path.join(cwd, 'logs'), ...more }, timeoutMs, input });
}

/** All a failed run said. */
const said = (e: unknown): string => `${(e as Error).message}\n${(e as { stdout?: string }).stdout ?? ''}`.replace(/\u001b\[[0-9;]*m/g, '');

/** Wrangler's own words, without its colours, log file line and advice to report a bug. */
function toolMessage(e: ToolError & { stdout?: string }): string {
  const text = said(e);
  // Why Cloudflare refused is on a line of its own, with its code.
  const errors = [...text.matchAll(/^.*\[ERROR\]\s*(.+)$|^\s*(.+\[code: \d+\].*)$/gm)].map((m) => (m[1] ?? m[2])!.trim());
  return errors.length ? errors.join(' ') : e.message;
}

export interface SignedIn {
  email: string;
  accounts: { id: string; name: string }[];
}

/** Null when Wrangler is signed out. */
export async function signedIn(): Promise<SignedIn | null> {
  const cwd = workFolder();
  try {
    let out: string;
    try {
      out = (await wrangler(['whoami', '--json'], cwd, 30_000)).stdout;
    } catch (e) {
      out = (e as { stdout?: string }).stdout ?? '';
      if (!out.includes('"loggedIn"')) throw e;
    }
    const who = JSON.parse(out.slice(out.indexOf('{')));
    if (!who.loggedIn) return null;
    if (typeof who.email !== 'string' || !who.email) throw new ToolError(`Wrangler did not say which email is signed in. Run: ${TOOL} login`, 'signed-out');
    return { email: who.email, accounts: Array.isArray(who.accounts) ? who.accounts : [] };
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

async function inFolder<T>(fn: (dir: string) => Promise<T>): Promise<T> {
  const dir = workFolder();
  try {
    return await fn(dir);
  } catch (e) {
    if (e instanceof ToolError && e.kind === 'failed') throw new ToolError(toolMessage(e));
    throw e;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

export const deployWorker = (w: Worker): Promise<void> =>
  inFolder(async (dir) => {
    writeWorker(dir, w);
    await wrangler(['deploy', '--config', 'wrangler.json'], dir, 600_000);
  });

export const deleteWorker = (account: string, name: string): Promise<void> =>
  inFolder(async (dir) => {
    fs.writeFileSync(path.join(dir, 'wrangler.json'), JSON.stringify({ name, account_id: account, compatibility_date: COMPATIBILITY_DATE, send_metrics: false }));
    await wrangler(['delete', name, '--config', 'wrangler.json'], dir, 180_000);
  });

/** File storage is turned off in the account. */
export class StorageOff extends ToolError {}

/** `r2 bucket list` shows one page of Cloudflare's list, so a name that is not on a full one is asked for by itself. */
const BUCKETS_PAGE = 20;

/** Wrangler, for what a Worker of the user's own and its things are called in one account. */
export class Things {
  constructor(private account: string, private worker: string) {}

  /** The account is named twice: the settings file does, but `r2 bucket list` does not read it. */
  private run(args: string[], o: { settings?: Record<string, unknown>; files?: Files; timeoutMs?: number; input?: string; output?: string } = {}): Promise<string> {
    return inFolder(async (dir) => {
      if (o.files) writeFiles(dir, o.files);
      const settings = o.settings ?? { name: this.worker, account_id: this.account, compatibility_date: COMPATIBILITY_DATE, send_metrics: false };
      fs.writeFileSync(path.join(dir, 'wrangler.json'), JSON.stringify(settings, null, 2));
      const { stdout } = await wrangler([...args, '--config', 'wrangler.json'], dir, o.timeoutMs ?? 120_000, { CLOUDFLARE_ACCOUNT_ID: this.account, ...(o.output ? { WRANGLER_OUTPUT_FILE_PATH: path.join(dir, o.output) } : {}) }, o.input);
      return o.output ? fs.readFileSync(path.join(dir, o.output), 'utf8') : stdout;
    });
  }

  private async json(args: string[]): Promise<Record<string, unknown>[]> {
    const out = await this.run(args);
    try {
      const all = JSON.parse(out.slice(Math.max(0, out.search(/^\[/m))));
      if (Array.isArray(all)) return all;
    } catch {}
    throw new ToolError(`"${TOOL} ${args.slice(0, 2).join(' ')}" gave an answer this plugin cannot read. Update Wrangler, or this plugin.`);
  }

  /** The names of the Worker's secrets. Null when there is no such Worker. */
  async secrets(): Promise<string[] | null> {
    try {
      return (await this.json(['secret', 'list', '--format', 'json'])).map((s) => String(s.name));
    } catch (e) {
      if (/\[code: (10007|10090)\]|Worker "[^"]*"[^\n]* not found/.test((e as Error).message)) return null;
      throw e;
    }
  }

  /** The databases' ids, by name. */
  async databases(): Promise<Map<string, string>> {
    return new Map((await this.json(['d1', 'list', '--json'])).map((d) => [String(d.name), String(d.uuid)]));
  }
  async makeDatabase(name: string, location: string): Promise<void> {
    await this.run(['d1', 'create', name, '--location', location]);
  }
  /** With everything in it. */
  async deleteDatabase(name: string): Promise<void> {
    await this.run(['d1', 'delete', name, '--skip-confirmation']);
  }

  /** Which of these buckets are there. Throws `StorageOff` when the account has no file storage. */
  async buckets(names: string[]): Promise<Set<string>> {
    try {
      const all = [...(await this.run(['r2', 'bucket', 'list'])).matchAll(/^\s*name:\s*(\S+)\s*$/gm)].map((m) => m[1]!);
      const there = new Set(names.filter((n) => all.includes(n)));
      if (all.length >= BUCKETS_PAGE) for (const n of names) if (!there.has(n) && (await this.hasBucket(n))) there.add(n);
      return there;
    } catch (e) {
      if (/\[code: 10042\]/.test((e as Error).message)) throw new StorageOff('File storage (R2) is off in this account.');
      throw e;
    }
  }
  private async hasBucket(name: string): Promise<boolean> {
    try {
      await this.run(['r2', 'bucket', 'info', name, '--json']);
      return true;
    } catch (e) {
      if (/\[code: 10006\]/.test((e as Error).message)) return false;
      throw e;
    }
  }
  async makeBucket(name: string): Promise<void> {
    await this.run(['r2', 'bucket', 'create', name]);
  }

  /** Runs the database changes that are not in the online database yet. */
  async migrate(database: string, settings: Record<string, unknown>): Promise<void> {
    await this.run(['d1', 'migrations', 'apply', database, '--remote'], { settings, timeoutMs: 600_000 });
  }

  /** Puts the Worker online, and gives its address. Its secrets stay. `files`: its code, when it is not in a folder already. */
  async deploy(settings: Record<string, unknown>, files?: Files): Promise<string> {
    const lines = (await this.run(['deploy'], { settings, files, timeoutMs: 600_000, output: 'deployed.ndjson' })).split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const targets: unknown[] = lines.find((l) => l.type === 'deploy')?.targets ?? [];
    // With or without https:// in front, by Wrangler's version.
    const host = targets.map((t) => /^(?:https:\/\/)?([\w.-]+\.workers\.dev)\/?$/.exec(String(t))?.[1]).find(Boolean);
    if (!host) throw new ToolError('Wrangler did not say the address of the Worker. Press Update to try again.');
    return `https://${host}`;
  }

  /** The value goes in on Wrangler's input. A failure is told in this plugin's words, as Wrangler's could repeat it. */
  async setSecret(name: string, value: string): Promise<void> {
    try {
      await this.run(['secret', 'put', name], { input: value });
    } catch (e) {
      const code = /\[code: \d+\]/.exec((e as Error).message)?.[0];
      throw new ToolError(`Cloudflare did not take the new value of ${name}.${code ? ` ${code}` : ''} Try again in a minute.`);
    }
  }
  /** Several in one request, so that none counts without the others. Null deletes one, which has to be there. */
  async setSecrets(values: Record<string, string | null>): Promise<void> {
    try {
      await this.run(['secret', 'bulk'], { input: JSON.stringify(values) });
    } catch (e) {
      const code = /\[code: \d+\]/.exec((e as Error).message)?.[0];
      throw new ToolError(`Cloudflare did not take the new sign-in settings.${code ? ` ${code}` : ''} Try again in a minute.`);
    }
  }
  async clearSecret(name: string): Promise<void> {
    await this.run(['secret', 'delete', name]);
  }
}
