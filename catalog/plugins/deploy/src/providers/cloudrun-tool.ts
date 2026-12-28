// The `gcloud` command-line tool. Read in December 2026 from https://docs.cloud.google.com/sdk/gcloud/reference/run/deploy,
// https://docs.cloud.google.com/run/docs/securing/identity-aware-proxy-cloud-run,
// https://docs.cloud.google.com/iap/docs/enabling-cloud-run and the tool's own help and source (version 584). Every
// command names its account, and every command about a project names it.
import fs from 'node:fs';
import path from 'node:path';
import { run, ToolError, workFolder } from '../run';

export const TOOL = 'gcloud';

/**
 * Every way the tool finds another sign-in, project or address than the named ones. Its config folder stays, and what
 * that folder sets against the named account is looked at in `config`.
 */
export const others = (env: NodeJS.ProcessEnv = process.env): string[] => [
  'GOOGLE_APPLICATION_CREDENTIALS', 'GOOGLE_CREDENTIALS', 'GOOGLE_CLOUD_KEYFILE_JSON', 'GOOGLE_OAUTH_ACCESS_TOKEN', 'GOOGLE_CLOUD_PROJECT', 'GCLOUD_PROJECT', 'GCP_PROJECT',
  ...Object.keys(env).filter((k) => /^CLOUDSDK_(AUTH|CORE|API_ENDPOINT_OVERRIDES|RUN|BILLING|IAP|ARTIFACTS|STORAGE)_|^CLOUDSDK_ACTIVE_CONFIG_NAME$/.test(k)),
];

async function gcloud(args: string[], timeoutMs = 120_000, cwd?: string): Promise<string> {
  const dir = cwd ?? workFolder();
  try {
    return (await run(TOOL, args, { cwd: dir, without: others(), with: { CLOUDSDK_CORE_DISABLE_PROMPTS: '1' }, timeoutMs })).stdout;
  } finally {
    if (!cwd) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

const json = (out: string): any => (out.trim() ? JSON.parse(out) : null);

/** The accounts signed in on this computer. */
export async function accounts(): Promise<string[]> {
  return (json(await gcloud(['auth', 'list', '--format=json'])) ?? []).map((a: any) => String(a.account));
}

/** The region the tool is set to, if any. Throws when it is set to use another sign-in than the named account. */
export async function config(): Promise<{ region?: string }> {
  const set = json(await gcloud(['config', 'list', '--format=json'])) ?? {};
  const over = ['impersonate_service_account', 'access_token_file', 'credential_file_override'].find((k) => set.auth?.[k]);
  if (over) throw new ToolError(`gcloud is set to sign in another way (auth/${over}), whatever account is named. Unset it: gcloud config unset auth/${over}`);
  return { region: set.run?.region };
}

const notFound = (e: unknown) => /NOT_FOUND|could not be found|cannot find|not found|matched no objects|does not exist/i.test((e as Error).message);
export const gone = (e: unknown): null => {
  if (notFound(e)) return null;
  throw e;
};

/** What one account and project is asked. */
export class Gcloud {
  constructor(readonly account: string, readonly project: string) {}

  private async call(args: string[], timeoutMs?: number, cwd?: string): Promise<any> {
    try {
      return json(await gcloud([...args, `--account=${this.account}`, `--project=${this.project}`, '--quiet', '--format=json'], timeoutMs, cwd));
    } catch (e) {
      if (!(e instanceof ToolError) || e.kind !== 'failed') throw e;
      if (/Reauthentication|refreshing your current auth|do not have an active account|does not have any valid credentials|invalid_grant|gcloud auth login/i.test(e.message)) {
        throw new ToolError(`The Google account ${this.account} is signed out. Run: gcloud auth login ${this.account}. ${e.message}`, 'signed-out');
      }
      if (/billing/i.test(e.message)) throw new ToolError(`The Google Cloud project ${this.project} needs a billing account. Add one in the console, then try again. ${e.message}`);
      throw e;
    }
  }

  async projects(): Promise<{ id: string; name: string }[]> {
    const out = json(await gcloud(['projects', 'list', `--account=${this.account}`, '--format=json', '--quiet'])) ?? [];
    return out.filter((p: any) => p.lifecycleState !== 'DELETE_REQUESTED').map((p: any) => ({ id: String(p.projectId), name: String(p.name ?? p.projectId) }));
  }

  async number(): Promise<string> {
    const n = (await this.call(['projects', 'describe', this.project]))?.projectNumber;
    if (!n) throw new ToolError(`Google did not say the number of the project ${this.project}.`);
    return String(n);
  }

  enable = (apis: string[]) => this.call(['services', 'enable', ...apis], 600_000);
  /** The account IAP calls the service as. */
  iapAgent = () => this.call(['services', 'identity', 'create', '--service=iap.googleapis.com']);

  describe(service: string, region: string): Promise<Service | null> {
    return this.call(['run', 'services', 'describe', service, `--region=${region}`]).catch(gone);
  }
  /** Builds the folder with its Dockerfile and runs it. */
  deploy(service: string, region: string, source: string, access: string[]): Promise<unknown> {
    return this.call(['run', 'deploy', service, `--source=${source}`, `--region=${region}`, `--labels=helenite-deploy=${service}`, ...access], 30 * 60_000, path.dirname(source));
  }
  invoker = (service: string, region: string, member: string) => this.call(['run', 'services', 'add-iam-policy-binding', service, `--region=${region}`, `--member=${member}`, '--role=roles/run.invoker']);

  private iap = (service: string, region: string) => [`--resource-type=cloud-run`, `--service=${service}`, `--region=${region}`];
  async allowedPeople(service: string, region: string): Promise<string[]> {
    const policy = await this.call(['iap', 'web', 'get-iam-policy', ...this.iap(service, region)]).catch(gone);
    const bindings: { role: string; members?: string[] }[] = policy?.bindings ?? [];
    return bindings.filter((b) => b.role === ACCESSOR).flatMap((b) => b.members ?? []).filter((m) => m.startsWith('user:')).map((m) => m.slice(5).toLowerCase());
  }
  allow = (service: string, region: string, email: string) => this.call(['iap', 'web', 'add-iam-policy-binding', ...this.iap(service, region), `--member=user:${email}`, `--role=${ACCESSOR}`]);
  shut = (service: string, region: string, email: string) => this.call(['iap', 'web', 'remove-iam-policy-binding', ...this.iap(service, region), `--member=user:${email}`, `--role=${ACCESSOR}`]);

  /** Whether an OAuth client of the user's own is set for IAP, on the service or the whole project. */
  async hasClient(service: string, region: string): Promise<boolean> {
    for (const where of [this.iap(service, region), []]) {
      const s = await this.call(['iap', 'settings', 'get', ...where]).catch(gone);
      if (s?.accessSettings?.oauthSettings?.clientId) return true;
    }
    return false;
  }

  deleteService = (service: string, region: string) => this.call(['run', 'services', 'delete', service, `--region=${region}`], 600_000).catch(gone);
  /** Every version of this one image. The repository stays. */
  deleteImages = (image: string) => this.call(['artifacts', 'docker', 'images', 'delete', image, '--delete-tags'], 600_000).catch(gone);
  /** The files under this one folder of the bucket. The bucket stays. */
  deleteSources = (bucket: string, service: string) => this.call(['storage', 'rm', `gs://${bucket}/services/${service}/**`], 600_000).catch(gone);
}

const ACCESSOR = 'roles/iap.httpsResourceAccessor';

export interface Service {
  status?: { url?: string };
  metadata?: { annotations?: Record<string, string> };
}
