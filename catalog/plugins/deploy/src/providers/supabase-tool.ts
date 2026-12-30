// The `supabase` command-line tool: who is signed in, the projects, and SQL in one of them. Read from Supabase CLI 3.8 and
// https://supabase.com/docs/reference/cli. Version 3 works on the local stack unless `--remote` names a project.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { run, ToolError, workFolder } from '../run';

export const TOOL = 'supabase';
const VERSION = 3;
/** Other ways the tool finds a sign-in, a project or a yes. They are taken away, so it is the one shown or none. */
const OTHERS = [
  'SUPABASE_ACCESS_TOKEN', 'SUPABASE_PROJECT_ID', 'SUPABASE_PROJECT_REF', 'SUPABASE_DB_PASSWORD', 'SUPABASE_DB_URL', 'SUPABASE_PROFILE', 'SUPABASE_YES', 'SUPABASE_WORKDIR', 'SUPABASE_ENV', 'SUPABASE_API_URL',
];

/** The tool is there, and too old. */
export class OldTool extends ToolError {
  constructor(version: string) {
    super(`Supabase’s tool is version ${version}. This needs version ${VERSION} or newer.`, 'missing');
  }
}

async function supabase(args: string[], cwd: string, timeoutMs = 60_000): Promise<string> {
  return (await run(TOOL, args, { cwd, without: OTHERS, with: { SUPABASE_TELEMETRY_DISABLED: '1' }, timeoutMs })).stdout;
}

/** The tool's own words: with JSON asked for, an error is JSON too. */
function told(e: unknown): Error {
  if (!(e instanceof ToolError) || e.kind !== 'failed') return e as Error;
  let message = e.message;
  try {
    const out = (e as { stdout?: string }).stdout ?? '';
    message = JSON.parse(out.slice(out.indexOf('{'))).error.message ?? message;
  } catch {
    // Not JSON: what it wrote to its error output.
  }
  return new ToolError(message, /Authentication failed|Access token not provided|supabase login/i.test(message) ? 'signed-out' : 'failed');
}

export async function command<T>(args: string[], o: { file?: string; files?: Record<string, string>; timeoutMs?: number } = {}): Promise<T> {
  const cwd = workFolder();
  try {
    if (o.file !== undefined) fs.writeFileSync(path.join(cwd, 'query.sql'), o.file, { mode: 0o600 });
    for (const [name, text] of Object.entries(o.files ?? {})) {
      fs.mkdirSync(path.dirname(path.join(cwd, name)), { recursive: true });
      fs.writeFileSync(path.join(cwd, name), text, { mode: 0o600 });
    }
    const out = await supabase([...args, '--output-format', 'json', '--agent', 'no'], cwd, o.timeoutMs);
    const at = out.search(/[[{]/);
    return (at < 0 ? undefined : JSON.parse(out.slice(at))) as T;
  } catch (e) {
    throw told(e);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 3 });
  }
}

/** The email that is signed in, or null. */
export async function signedIn(): Promise<string | null> {
  const cwd = workFolder();
  try {
    const version = /(\d+)\.\d+\.\d+/.exec(await supabase(['--version'], cwd));
    if (version && Number(version[1]) < VERSION) throw new OldTool(version[0]);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 3 });
  }
  try {
    const { email } = await command<{ email?: string }>(['whoami']);
    if (!email) throw new ToolError(`Supabase did not say which email is signed in. Run: ${TOOL} login`, 'signed-out');
    return email;
  } catch (e) {
    if (e instanceof ToolError && e.kind === 'signed-out') return null;
    throw e;
  }
}

export interface Project {
  /** What Supabase calls the ref: 20 letters. */
  id: string;
  name: string;
  status?: string;
}

export async function projects(): Promise<Project[]> {
  const { projects: all } = await command<{ projects?: (Project & { ref?: string })[] }>(['projects', 'list']);
  return (all ?? []).map((p) => ({ id: p.ref ?? p.id, name: p.name, status: p.status }));
}

/** A region of Supabase's near this computer. A project cannot be moved later. */
export function region(zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''): { id: string; name: string } {
  if (/^(Europe|Africa)\//.test(zone)) return { id: 'eu-central-1', name: 'Frankfurt' };
  if (/^Australia\//.test(zone)) return { id: 'ap-southeast-2', name: 'Sydney' };
  if (/^Asia\//.test(zone)) return { id: 'ap-southeast-1', name: 'Singapore' };
  return { id: 'us-east-1', name: 'North Virginia' };
}

export async function createProject(name: string): Promise<string> {
  const { organizations } = await command<{ organizations?: { id: string; name: string }[] }>(['orgs', 'list']);
  if (organizations?.length !== 1) {
    throw new ToolError(organizations?.length ? 'You have more than one Supabase organization, and they can have different plans. Make the project in Supabase, then pick it here.' : 'You have no Supabase organization yet. Open Supabase once to make one.');
  }
  // The tool takes the password only this way. Nothing uses it again, so it is kept nowhere: Supabase can set a new one.
  const made = await command<{ ref?: string; id?: string }>(['projects', 'create', name, '--org-id', organizations[0]!.id, '--db-password', randomBytes(32).toString('base64url'), '--region', region().id, '--yes'], { timeoutMs: 180_000 });
  const ref = made?.ref ?? made?.id;
  if (!ref) throw new ToolError('Supabase did not say which project it made. Look in Supabase, then try again.');
  return ref;
}

/** The key every page carries. It is made to be public: what it opens is what the tables' rules allow. */
export async function publishableKey(ref: string): Promise<string> {
  const { keys } = await command<{ keys?: { type?: string; api_key?: string; name?: string }[] }>(['projects', 'api-keys', `--remote=${ref}`]);
  const all = (keys ?? []).filter((k) => k.type === 'publishable' && k.api_key?.startsWith('sb_publishable_'));
  const key = (all.find((k) => k.name === 'default') ?? all[0])?.api_key;
  if (!key) throw new ToolError(`This Supabase project has no publishable key. Make one at https://supabase.com/dashboard/project/${ref}/settings/api-keys, then try again.`);
  return key;
}

/** Runs SQL as the project's owner. The text goes in a file only this user can read, never on the command line. */
export const sql = <T>(ref: string, text: string): Promise<T[]> =>
  command<T[]>(['db', 'query', `--remote=${ref}`, '--file', 'query.sql', '--yes'], { file: text, timeoutMs: 180_000 }).then((r) => (Array.isArray(r) ? r : []));

/** Puts one Edge Function online. It is told apart from the project's others by its name, and none of those is touched. */
export async function deployFunction(ref: string, name: string, code: string): Promise<void> {
  // The function checks who asks by itself: Supabase's own check wants a token of the project's.
  const files = { 'supabase/config.toml': `project_id = "${name}"\n\n[functions.${name}]\nverify_jwt = false\n`, [`supabase/functions/${name}/index.ts`]: code };
  await command(['functions', 'deploy', name, `--remote=${ref}`, '--no-verify-jwt', '--use-api', '--yes'], { files, timeoutMs: 300_000 });
}
export const functions = async (ref: string): Promise<string[]> => {
  const got = await command<{ functions?: { slug?: string; name?: string }[] } | { slug?: string; name?: string }[]>(['functions', 'list', `--remote=${ref}`]);
  return (Array.isArray(got) ? got : (got?.functions ?? [])).map((f) => String(f.slug ?? f.name));
};
export const deleteFunction = (ref: string, name: string): Promise<unknown> => command(['functions', 'delete', name, `--remote=${ref}`, '--yes'], { timeoutMs: 120_000 });
/** The value goes in a file only this user can read. A failure is told in this plugin's words, as the tool's could repeat it. */
export async function setSecret(ref: string, name: string, value: string): Promise<void> {
  try {
    await command(['secrets', 'set', '--env-file', 'secret.env', `--remote=${ref}`, '--yes'], { files: { 'secret.env': `${name}=${value}\n` }, timeoutMs: 120_000 });
  } catch (e) {
    if (e instanceof ToolError && e.kind !== 'failed') throw e;
    throw new ToolError('Supabase did not take the list of who can use the database. Try again in a minute.');
  }
}
export const unsetSecret = (ref: string, name: string): Promise<unknown> => command(['secrets', 'unset', name, `--remote=${ref}`, '--yes'], { timeoutMs: 120_000 });
