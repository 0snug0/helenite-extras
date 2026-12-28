// AWS Amplify Hosting as a page host: a manual deploy of a zip, with no repository and no build.
import { upload } from '../http';
import { limitedAccount } from '../limited';
import { hash } from '../local';
import { filesHash, type Files } from '../pack';
import { ToolError } from '../run';
import type { Services } from '../services';
import { zip } from '../zip';
import { Aws, BRANCH, profiles, regionOf, TOOL } from './aws-tool';
import type { HostSession, PageFiles, PageHost } from './parts';
import { slugId } from './slug';
import type { Online, ToolState } from './types';

// AWS's rule for a single-page app (hosting/userguide/redirect-rewrite-examples.html), with every kind of file the pages
// may hold left alone.
const FILES = 'css|gif|ico|jpg|jpeg|js|mjs|png|avif|txt|svg|woff|woff2|ttf|otf|map|json|webp|wasm|mp3|wav|ogg|mp4|webm';
export const SPA_RULES = [{ source: `</^[^.]+$|\\.(?!(${FILES})$)([^.]+$)/>`, status: '200', target: '/index.html' }];

/** The format of https://docs.aws.amazon.com/amplify/hosting/userguide/custom-header-YAML-format.html */
export const headerYaml = (headers: Record<string, string>): string =>
  `customHeaders:\n  - pattern: '**'\n    headers:\n${Object.entries(headers).map(([k, v]) => `      - key: ${JSON.stringify(k)}\n        value: ${JSON.stringify(v)}\n`).join('')}`;

async function allowed(): Promise<void> {
  const why = await limitedAccount('aws');
  if (why) throw new ToolError(why);
}

/** The picked profile and its region, checked against AWS. */
async function signIn(profile: string | undefined, region?: string): Promise<{ aws: Aws; account: string }> {
  await allowed();
  if (!profile) throw new ToolError('Pick an AWS profile.');
  if (!(await profiles()).includes(profile)) throw new ToolError(`There is no AWS profile ${profile} on this computer any more.`, 'signed-out');
  const aws = new Aws(profile, region ?? (await regionOf(profile)));
  return { aws, account: await aws.account() };
}

class AmplifySession implements HostSession {
  constructor(private record: Online, private aws: Aws, private services: Services, private saved: () => Promise<void>) {}

  private async note(what: Record<string, string>): Promise<void> {
    Object.assign(this.record.made, what);
    await this.saved();
  }

  async publish(o: PageFiles, step: (text: string) => void): Promise<void> {
    step('Uploading the pages…');
    const { made, id } = this.record;
    const files: Files = new Map(o.files);
    // A site may bring its own headers.
    const own = !o.spa && files.has('customHttp.yml');
    const yaml = headerYaml(o.headers);
    if (!own) files.set('customHttp.yml', Buffer.from(yaml));
    const rules = [...(o.spa ? ['--custom-rules', JSON.stringify(SPA_RULES)] : []), ...(own ? [] : ['--custom-headers', yaml])];
    const settings = hash(JSON.stringify(rules));

    let app = made.site ? await this.aws.app(made.site) : await this.aws.named(id);
    const isNew = !app;
    // The name has a random part and was saved before it was made: one that is there was made by a try that stopped.
    if (!app) app = await this.aws.createApp(id, rules);
    const changed = made.site !== app.appId;
    if (changed) for (const k of ['deployed', 'rules', 'job']) delete made[k];
    await this.note({ site: app.appId, ...(isNew ? { rules: settings } : {}) });
    if (rules.length && made.rules !== settings) {
      await this.aws.updateApp(app.appId, rules);
      await this.note({ rules: settings });
    }
    await this.aws.ensureBranch(app.appId);
    this.record.url = `https://${BRANCH}.${app.defaultDomain}`;
    await this.saved();

    const pages = filesHash(files);
    if (made.deployed === pages) return;
    await this.deploy(app.appId, zip(files), step);
    await this.note({ deployed: pages });
  }

  private async deploy(app: string, bytes: Buffer, step: (text: string) => void): Promise<void> {
    const { made } = this.record;
    // A deployment that was never started keeps the next one out.
    if (made.job) await this.aws.stopJob(app, made.job).catch(() => {});
    const { jobId, zipUploadUrl } = await this.aws.createDeployment(app);
    if (!jobId || !zipUploadUrl) throw new ToolError('AWS did not say where to upload the pages. Try again.');
    await this.note({ job: jobId });
    try {
      await upload(zipUploadUrl, bytes);
      await this.aws.startDeployment(app, jobId);
    } catch (e) {
      await this.aws.stopJob(app, jobId).catch(() => {});
      throw e;
    }
    step('Waiting for AWS to put the pages online…');
    for (let tries = 0; tries < 150; tries++) {
      const status = await this.aws.jobStatus(app, jobId);
      if (status === 'SUCCEED' || status === 'FAILED' || status === 'CANCELLED') {
        delete made.job;
        await this.saved();
        if (status === 'SUCCEED') return;
        throw new ToolError(`AWS could not put the pages online (${status.toLowerCase()}). Look in the Amplify console, then try again.`);
      }
      await this.services.sleep(2000);
    }
    throw new ToolError('AWS has not finished after five minutes. Press Update to try again.');
  }

  async remove(step: (text: string) => void): Promise<void> {
    const { made } = this.record;
    if (!made.site) return;
    step('Taking the pages down…');
    await this.aws.deleteApp(made.site);
    for (const k of ['site', 'deployed', 'rules', 'job']) delete made[k];
    await this.saved();
  }

  close(): void {}
}

const CONSOLE = 'console.aws.amazon.com/amplify';

export const aws = (services: Services): PageHost => ({
  id: 'aws',
  name: 'AWS',
  aloneName: 'AWS Amplify',
  install: 'brew install awscli',
  signIn: `${TOOL} configure sso`,
  teamLabel: { label: 'Project', hint: '' },
  files: 'Anyone can download',
  fields: [{
    id: 'profile',
    label: 'AWS profile',
    hint: 'Named on every command',
    placeholder: 'Pick a profile',
    empty: 'None picked',
    check: (v) => (v ? null : 'Pick a profile.'),
    options: async () => (await profiles()).map((p) => ({ id: p, name: p })),
  }],

  async state(): Promise<ToolState> {
    try {
      const why = await limitedAccount('aws');
      if (why) return { state: 'refused', message: why };
      const n = (await profiles()).length;
      if (!n) return { state: 'signed-out', message: `Set up a profile: run ${this.signIn} in a terminal.` };
      return { state: 'ready', account: '', says: `${n} profile${n === 1 ? '' : 's'}` };
    } catch (e) {
      return { state: e instanceof ToolError ? e.kind : 'failed', message: (e as Error).message };
    }
  },

  // There are no teams: the profile says which account.
  teams: async () => [],
  newId: slugId,
  // AWS gives the address when it makes the app.
  address: () => '',

  async plan(_team, extra) {
    const { aws, account } = await signIn(extra.profile);
    return {
      creates: ['An app in AWS Amplify Hosting, with one branch'],
      costs: ['AWS can bill for Amplify Hosting: what visitors download and what is stored, past what your account’s free offer covers.'],
      facts: [`AWS account ${account}, profile ${aws.profile}, region ${aws.region}.`],
    };
  },

  async ready(record) {
    await allowed();
    const profile = record.host?.team ?? record.extra?.profile;
    await signIn(profile, record.host?.region);
  },

  async open(record, _team, saved) {
    const { host } = record;
    const { aws, account } = await signIn(host?.team ?? record.extra?.profile, host?.region);
    if (host && host.account !== account) throw new ToolError(`This was put online in the AWS account ${host.account}, and the profile ${aws.profile} now signs in to ${account}.`, 'signed-out');
    if (!host) {
      record.host = { account, team: aws.profile, region: aws.region };
      await saved();
    }
    return new AmplifySession(record, aws, services, saved);
  },

  page: (record) => {
    const region = record.host?.region;
    return region ? `https://${region}.${CONSOLE}/apps${record.made.site ? `/${record.made.site}` : ''}` : `https://${CONSOLE}`;
  },
});
