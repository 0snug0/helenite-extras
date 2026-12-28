// The `netlify` command-line tool: who is signed in, making a site, putting a folder online and deleting the site. Read
// from Netlify CLI 27.33 and https://docs.netlify.com/api-and-cli-guides/cli-guides/get-started-with-cli/.
import fs from 'node:fs';
import path from 'node:path';
import { writeFiles, type Files } from '../pack';
import { run, ToolError, workFolder } from '../run';

export const TOOL = 'netlify';
/** Other ways the tool finds a sign-in or a site. They are taken away, so it is the one shown or none. */
const OTHERS = ['NETLIFY_AUTH_TOKEN', 'NETLIFY_SITE_ID', 'NETLIFY_API_URL', 'NETLIFY_ACCOUNT_ID', 'NETLIFY_DEPLOY_SOURCE'];

async function inFolder<T>(fn: (dir: string) => Promise<T>): Promise<T> {
  const dir = workFolder();
  try {
    return await fn(dir);
  } catch (e) {
    if (!(e instanceof ToolError) || e.kind !== 'failed') throw e;
    const text = e.message.replace(/\u001b\[[0-9;]*m/g, '');
    const words = [...text.matchAll(/^\s*›?\s*Error:\s*(.+)$/gm)].map((m) => m[1]!.trim()).join(' ') || text;
    throw Object.assign(new ToolError(words, /Authentication required|session has expired|netlify login/i.test(text) ? 'signed-out' : 'failed'), { stdout: (e as { stdout?: string }).stdout });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}
const netlify = async (args: string[], cwd: string, timeoutMs = 60_000) =>
  (await run(TOOL, args, { cwd, without: OTHERS, with: { NETLIFY_TELEMETRY_DISABLED: '1' }, timeoutMs })).stdout;
const parse = <T>(out: string): T => {
  const at = out.search(/[[{]/);
  return (at < 0 ? undefined : JSON.parse(out.slice(at))) as T;
};

/** The email that is signed in, or null. The tool calls it an error that the folder has no site, and says who all the same. */
export async function signedIn(): Promise<string | null> {
  const out = await inFolder((dir) => netlify(['status', '--json'], dir)).catch((e) => {
    const text = (e as { stdout?: string }).stdout ?? '';
    if (!text.includes('"loggedIn"')) throw e;
    return text;
  });
  const said = parse<{ loggedIn?: boolean; account?: { Email?: string } | null }>(out);
  if (!said?.loggedIn) return null;
  if (!said.account?.Email) throw new ToolError(`Netlify did not say which email is signed in. Run: ${TOOL} login`, 'signed-out');
  return said.account.Email;
}

const api = <T>(method: string, data: object = {}): Promise<T> =>
  inFolder(async (dir) => parse<T>(await netlify(['api', method, '--data', JSON.stringify(data)], dir)));

export interface Team {
  slug: string;
  name: string;
  /** The plan's name, such as Free. */
  type_name?: string;
}
export interface Site {
  id: string;
  name: string;
  published_deploy?: { id?: string } | null;
}

export const teams = async (): Promise<Team[]> => (await api<Team[] | undefined>('listAccountsForUser')) ?? [];

const gone = (e: unknown): null => {
  if (/\b404\b|Not Found/i.test((e as Error).message)) return null;
  throw e;
};
export const site = (id: string): Promise<Site | null> => api<Site>('getSite', { site_id: id }).catch(gone);
/** A site of the user's by its exact name. */
export const named = async (name: string): Promise<Site | null> => ((await api<Site[] | undefined>('listSites', { name, filter: 'all' })) ?? []).find((s) => s.name === name) ?? null;
/** Through the API: `sites:create` picks another name when this one is taken. */
export const createSite = (team: string, name: string): Promise<Site> => api<Site>('createSiteInTeam', { account_slug: team, body: { name } });
export const deleteSite = async (id: string): Promise<void> => void (await api('deleteSite', { site_id: id }).catch(gone));

/** Puts files online as they are: nothing is built, here or at Netlify. Gives the id of the deploy. */
export const deploy = (id: string, files: Files): Promise<string> =>
  inFolder(async (dir) => {
    fs.mkdirSync(path.join(dir, 'public'));
    writeFiles(path.join(dir, 'public'), files);
    const said = parse<{ deploy_id?: string }>(await netlify(['deploy', '--prod', '--no-build', '--dir', 'public', '--site', id, '--json'], dir, 600_000));
    if (!said?.deploy_id) throw new ToolError('Netlify did not say that the pages are online. Try again.');
    return said.deploy_id;
  });
