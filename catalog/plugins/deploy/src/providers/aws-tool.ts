// The `aws` command-line tool: the profiles, who one signs in as, and Amplify Hosting's manual deploy. Read in December
// 2026 from https://docs.aws.amazon.com/cli/latest/reference/amplify/ and
// https://docs.aws.amazon.com/amplify/hosting/userguide/manual-deploys.html. Every command names its profile.
import fs from 'node:fs';
import { run, ToolError, workFolder } from '../run';

export const TOOL = 'aws';
export const BRANCH = 'main';

/** Every way the tool finds another sign-in, region or address than the named profile's. Its config files stay. */
export const others = (env: NodeJS.ProcessEnv = process.env): string[] => [
  'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN', 'AWS_SECURITY_TOKEN', 'AWS_CREDENTIAL_EXPIRATION', 'AWS_PROFILE', 'AWS_DEFAULT_PROFILE', 'AWS_REGION', 'AWS_DEFAULT_REGION',
  'AWS_ACCOUNT_ID', 'AWS_ROLE_ARN', 'AWS_ROLE_SESSION_NAME', 'AWS_WEB_IDENTITY_TOKEN_FILE', 'AWS_CONTAINER_CREDENTIALS_RELATIVE_URI', 'AWS_CONTAINER_CREDENTIALS_FULL_URI',
  'AWS_CONTAINER_AUTHORIZATION_TOKEN', 'AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE', ...Object.keys(env).filter((k) => k.startsWith('AWS_ENDPOINT_URL')),
];

async function aws(args: string[], timeoutMs = 60_000): Promise<string> {
  const dir = workFolder();
  try {
    // No pager, and no falling back to the sign-in of a machine in the cloud.
    return (await run(TOOL, args, { cwd: dir, without: others(), with: { AWS_PAGER: '', AWS_EC2_METADATA_DISABLED: 'true' }, timeoutMs })).stdout;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

export async function profiles(): Promise<string[]> {
  return (await aws(['configure', 'list-profiles'])).split('\n').map((l) => l.trim()).filter(Boolean);
}

/** The profile's own region. Nothing is guessed. */
export async function regionOf(profile: string): Promise<string> {
  const region = await aws(['configure', 'get', 'region', '--profile', profile]).then((out) => out.trim(), (e) => {
    if (e instanceof ToolError && e.kind === 'missing') throw e;
    return '';
  });
  if (!region) throw new ToolError(`The AWS profile ${profile} has no region. Set one, for example: aws configure set region us-east-1 --profile ${profile}`);
  return region;
}

/** What one profile and region is asked. */
export class Aws {
  constructor(readonly profile: string, readonly region: string) {}

  private async call<T>(service: string, command: string, args: string[] = []): Promise<T> {
    let out: string;
    try {
      out = await aws([service, command, ...args, '--profile', this.profile, '--region', this.region, '--output', 'json']);
    } catch (e) {
      if (!(e instanceof ToolError) || e.kind !== 'failed') throw e;
      if (/Unable to locate credentials|expired|InvalidClientTokenId|UnrecognizedClientException|SSO (session|token)/i.test(e.message)) {
        throw new ToolError(`The AWS profile ${this.profile} is signed out. Run: aws sso login --profile ${this.profile} (or renew its keys). ${e.message}`, 'signed-out');
      }
      throw e;
    }
    return (out.trim() ? JSON.parse(out) : {}) as T;
  }

  async account(): Promise<string> {
    const { Account } = await this.call<{ Account?: string }>('sts', 'get-caller-identity');
    if (!Account) throw new ToolError(`AWS did not say which account the profile ${this.profile} signs in to.`);
    return Account;
  }

  private amplify = <T>(command: string, args: string[] = []): Promise<T> => this.call<T>('amplify', command, args);
  private branch = (app: string) => ['--app-id', app, '--branch-name', BRANCH];

  app(id: string): Promise<App | null> {
    return this.amplify<{ app: App }>('get-app', ['--app-id', id]).then((r) => r.app, gone);
  }
  async named(name: string): Promise<App | null> {
    return ((await this.amplify<{ apps?: App[] }>('list-apps')).apps ?? []).find((a) => a.name === name) ?? null;
  }
  async createApp(name: string, more: string[]): Promise<App> {
    return (await this.amplify<{ app: App }>('create-app', ['--name', name, '--platform', 'WEB', '--tags', `helenite-deploy=${name}`, ...more])).app;
  }
  updateApp = (id: string, more: string[]) => this.amplify('update-app', ['--app-id', id, ...more]);
  deleteApp = async (id: string): Promise<void> => void (await this.amplify('delete-app', ['--app-id', id]).catch(gone));
  async ensureBranch(app: string): Promise<void> {
    if (await this.amplify('get-branch', this.branch(app)).catch(gone)) return;
    await this.amplify('create-branch', [...this.branch(app), '--no-enable-auto-build']);
  }
  createDeployment = (app: string) => this.amplify<{ jobId?: string; zipUploadUrl?: string }>('create-deployment', this.branch(app));
  startDeployment = (app: string, job: string) => this.amplify('start-deployment', [...this.branch(app), '--job-id', job]);
  stopJob = (app: string, job: string) => this.amplify('stop-job', [...this.branch(app), '--job-id', job]);
  async jobStatus(app: string, job: string): Promise<string> {
    return (await this.amplify<{ job?: { summary?: { status?: string } } }>('get-job', [...this.branch(app), '--job-id', job])).job?.summary?.status ?? '';
  }
}

export interface App {
  appId: string;
  name: string;
  defaultDomain: string;
}

const gone = (e: unknown): null => {
  if (/NotFoundException/.test((e as Error).message)) return null;
  throw e;
};
