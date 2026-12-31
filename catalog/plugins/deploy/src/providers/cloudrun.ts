// Google Cloud Run, for a folder with its own server: built from its Dockerfile, private unless anyone may open it.
// Named people sign in through IAP, which lets them in only once the user has made an OAuth client for it.
import fs from 'node:fs';
import path from 'node:path';
import { limitedAccount } from '../limited';
import { hash } from '../local';
import { filesHash, writeFiles, type Files } from '../pack';
import { ToolError, workFolder } from '../run';
import type { Services } from '../services';
import { accounts, config, Gcloud, TOOL } from './cloudrun-tool';
import { slugId } from './slug';
import type { Online, Provider, Session, ToolState } from './types';

/** When the tool is set to no region of its own. */
const REGION = 'us-central1';
const COST = 'Cloud Run needs a billing account. Building, storing and running it can cost money.';
const CONSOLE = 'https://console.cloud.google.com';
const APIS = ['run.googleapis.com', 'cloudbuild.googleapis.com', 'artifactregistry.googleapis.com'];

/** Where `gcloud run deploy --source` puts what it makes: the bucket (when the service does not say) and the image. */
export const sourceBucket = (project: string, region: string): string => `run-sources-${project.replace(/[:.]/g, '_').replace(/google/g, 'elgoog')}-${region}`;
export const imageOf = (project: string, region: string, service: string): string => `${region}-docker.pkg.dev/${project.replace(':', '/')}/cloud-run-source-deploy/${service}`;

async function signIn(account: string | undefined, project: string): Promise<Gcloud> {
  const why = await limitedAccount('gcp');
  if (why) throw new ToolError(why);
  if (!account) throw new ToolError('Pick a Google account.');
  if (!project) throw new ToolError('Pick a Google Cloud project.');
  if (!(await accounts()).includes(account)) throw new ToolError(`${account} is not signed in on this computer. Run: gcloud auth login ${account}`, 'signed-out');
  return new Gcloud(account, project);
}

const step1 = (project: string) => ({
  text: 'Nobody can open it yet. Make an OAuth client once in the Google Cloud console and choose it for IAP in this project (the plugin’s README has the steps), then press Refresh.',
  url: `${CONSOLE}/security/iap?project=${encodeURIComponent(project)}`,
});

class RunSession implements Session {
  // A server is given no notes.
  notes: Session['notes'] = { list: async () => [], put: async () => {}, remove: async () => {} };

  constructor(private record: Online, private gcloud: Gcloud, private region: string, private services: Services, private saved: () => Promise<void>) {}

  private async note(what: Record<string, string>): Promise<void> {
    Object.assign(this.record.made, what);
    await this.saved();
  }

  async prepare(_o: unknown, step: (text: string) => void): Promise<void> {
    const { id, made, people } = this.record;
    step('Turning on what Google needs…');
    await this.gcloud.enable(people ? [...APIS, 'iap.googleapis.com'] : APIS);
    if (!made.service && (await this.gcloud.describe(id, this.region))) throw new ToolError(`The project ${this.record.project} already has a service called ${id}, which Deploy did not make.`);
    if (people) await this.gcloud.iapAgent();
  }

  async publish(o: { build: (page: object | null) => Files; exec?: string[] }, step: (text: string) => void): Promise<void> {
    const { id, project, people, made } = this.record;
    const files = o.build(null);
    const access = people ? ['--no-allow-unauthenticated', '--iap'] : ['--allow-unauthenticated', '--no-iap'];
    const pages = hash(JSON.stringify([filesHash(files), o.exec ?? [], access]));
    if (made.deployed !== pages) {
      // Noted before the build, so that Remove finds what a failed one left.
      await this.note({ service: id, image: imageOf(project, this.region, id), bucket: made.bucket ?? sourceBucket(project, this.region) });
      step('Uploading and building. This takes a few minutes…');
      const dir = workFolder();
      try {
        const source = path.join(dir, 'source');
        writeFiles(source, files);
        for (const p of o.exec ?? []) fs.chmodSync(path.join(source, p), 0o755);
        await this.gcloud.deploy(id, this.region, source, [...access, '--invoker-iam-check']);
        // The build costs money: the same files are not built again when a later step fails.
        await this.note({ deployed: pages });
      } finally {
        fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
      }
    }
    const service = await this.gcloud.describe(id, this.region);
    const url = service?.status?.url;
    if (!url) throw new ToolError('Google did not say the address of the service. Press Update to try again.');
    const bucket = /^gs:\/\/([^/]+)\//.exec(service.metadata?.annotations?.['run.googleapis.com/build-source-location'] ?? '')?.[1];
    this.record.url = url;
    await this.note(bucket ? { bucket } : {});
    if (people) {
      await this.gcloud.invoker(id, this.region, `serviceAccount:service-${await this.gcloud.number()}@gcp-sa-iap.iam.gserviceaccount.com`);
      await this.stranger(url, step);
      await this.apply(people);
    }
    if (!people) await this.open(url);
  }

  /** A request with no sign-in must be refused, or the service goes again. */
  private async stranger(url: string, step: (text: string) => void): Promise<void> {
    step('Checking that a stranger is refused…');
    for (let tries = 0; tries < 10; tries++) {
      const { status, location } = await this.services.ask(url);
      if (status === 401 || status === 403 || (status === 302 && /^https:\/\/accounts\.google\.com\//.test(location ?? ''))) return;
      if (status >= 200 && status < 400) {
        await this.gcloud.deleteService(this.record.id, this.region);
        delete this.record.made.deployed;
        this.record.url = '';
        await this.saved();
        throw new ToolError(`A stranger could open ${url}, so the service was deleted. Look at the project’s permissions, then try again.`);
      }
      await this.services.sleep(3000);
    }
    throw new ToolError(`Could not check that a stranger is refused at ${url}. Press Update to try again.`);
  }

  private async open(url: string): Promise<void> {
    const { status } = await this.services.ask(url);
    if (status === 401 || status === 403) throw new ToolError('Google did not make it open to anyone: your organization may not allow public services.');
  }

  /** Who IAP lets in. Without the user's OAuth client nobody is added, and the row says what to do. */
  private async apply(people: string[]): Promise<void> {
    const { id, made, project } = this.record;
    if (!made.service) return;
    const have = await this.gcloud.allowedPeople(id, this.region);
    for (const email of have.filter((e) => !people.includes(e))) await this.gcloud.shut(id, this.region, email);
    if (!people.length) return;
    if (await this.gcloud.hasClient(id, this.region)) {
      for (const email of people.filter((e) => !have.includes(e))) await this.gcloud.allow(id, this.region, email);
      delete this.record.todo;
    } else this.record.todo = step1(project);
    await this.saved();
  }

  setPeople(o: { people: string[] | null }): Promise<void> {
    return this.apply(o.people ?? []);
  }

  look(): Promise<void> {
    return this.apply(this.record.people ?? []);
  }

  data = async () => ({});

  async remove(step: (text: string) => void): Promise<void> {
    const { id, made } = this.record;
    const gone = async (...keys: string[]) => {
      for (const k of keys) delete made[k];
      await this.saved();
    };
    if (made.service) {
      step('Deleting the service…');
      await this.gcloud.deleteService(id, this.region);
      await gone('service', 'deployed');
    }
    if (made.image) {
      step('Deleting its images…');
      await this.gcloud.deleteImages(made.image);
      await gone('image');
    }
    if (made.bucket) {
      step('Deleting its source files…');
      await this.gcloud.deleteSources(made.bucket, id);
      await gone('bucket');
    }
  }

  close(): void {}
}

export const cloudrun = (services: Services): Provider => ({
  id: 'cloudrun',
  name: 'Google Cloud Run',
  kinds: ['server'],
  install: 'brew install --cask gcloud-cli',
  signIn: `${TOOL} auth login`,
  script: '',
  form: {
    signIn: 'They sign in with Google', method: 'Google',
    emails: 'Their Google emails',
    project: { label: 'Project', hint: 'Your Google Cloud project' },
    files: 'Sent to Google to build',
    fields: [],
    account: { label: 'Account', hint: 'Named on every command', options: async () => (await accounts()).map((a) => ({ id: a, name: a })) },
    warning: COST,
  },

  async state(): Promise<ToolState> {
    try {
      const why = await limitedAccount('gcp');
      if (why) return { state: 'refused', message: why };
      const n = (await accounts()).length;
      if (!n) return { state: 'signed-out', message: `Sign in: run ${this.signIn} in a terminal.` };
      return { state: 'ready', account: '', says: `${n} account${n === 1 ? '' : 's'}` };
    } catch (e) {
      return { state: e instanceof ToolError ? e.kind : 'failed', message: (e as Error).message };
    }
  },

  projects: async (account) => new Gcloud(account, '').projects(),
  newId: (source) => {
    const id = slugId(source);
    return /^[a-z]/.test(id) ? id : `app-${id}`;
  },
  // Google gives the address when it makes the service.
  address: async () => '',
  pages: (record) => {
    const at = record.made.region;
    if (!at || !record.made.service) return [];
    const to = `${CONSOLE}/run/detail/${at}/${record.id}`;
    const q = `?project=${encodeURIComponent(record.project)}`;
    return [{ name: 'Cloud Run', url: `${to}/metrics${q}` }, { name: 'Cloud Run logs', url: `${to}/logs${q}` }];
  },

  async plan(o) {
    const gcloud = await signIn(o.account, o.project);
    const region = (await config()).region ?? REGION;
    await gcloud.number();
    return {
      creates: ['A service in Cloud Run, built from the Dockerfile', 'Its container image, in the repository cloud-run-source-deploy', 'Its source files, in Cloud Storage'],
      costs: [COST],
      facts: [`Region ${region}. Google’s Run, Cloud Build, Artifact Registry and IAP are turned on in the project if they are not.`, 'Your server has to listen on the port Cloud Run gives in PORT (8080).'],
      project: o.project,
      ...(o.open ? {} : { after: ['Once for the project: make an OAuth client in the console for IAP. Until then nobody gets in.'] }),
    };
  },

  async open(record, saved) {
    const gcloud = await signIn(record.account, record.project);
    const { region: set } = await config();
    if (!record.made.region) {
      record.made.region = set ?? REGION;
      await saved();
    }
    return new RunSession(record, gcloud, record.made.region, services, saved);
  },

  leaves: () => ['the project', 'its cloud-run-source-deploy repository and Cloud Storage bucket', 'the APIs turned on', 'the OAuth client'],
  leavesIn: 'Google Cloud',
});
