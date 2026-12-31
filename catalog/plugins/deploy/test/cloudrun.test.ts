// Google Cloud Run, for a folder with its own server, against a stand-in for `gcloud`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Request } from '../src/deploys';
import { cloudrun, sourceBucket } from '../src/providers/cloudrun';
import { others } from '../src/providers/cloudrun-tool';
import type { Services } from '../src/services';
import { signInStore } from './sign-in-store';

vi.mock('page:helenite.css', () => ({ default: '/* styles */' }));
const { Deploys } = await import('../src/deploys');

const ME = 'sam@x.example';
const env = { ...process.env };
let root: string;
let file: string;
/** What a request with no sign-in gets. */
let stranger: number;
let deploys: InstanceType<typeof Deploys>;

const cloud = () => JSON.parse(fs.readFileSync(file, 'utf8'));
const set = (change: (s: any) => void) => { const s = cloud(); change(s); fs.writeFileSync(file, JSON.stringify(s)); };
const write = (p: string, text: string) => { const abs = path.join(root, p); fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, text); };
const calls = () => cloud().calls as string[];
const changed = () => calls().filter((c) => / (enable|create|deploy|delete|rm|add-iam-policy-binding|remove-iam-policy-binding) /.test(c));
const service = () => cloud().gcp.services[0];
const accounts = (all: unknown[]) => vi.stubGlobal('window', { helenite: { accounts: { forThisVault: async () => all } } });
const request = (more: Partial<Request> = {}): Request => ({ source: deploys.sources()[0]!, provider: 'cloudrun', account: ME, project: 'rivera-home', newProject: false, people: [ME], ...more });

beforeEach(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-run-')));
  const bin = path.join(root, '.bin');
  fs.mkdirSync(bin);
  fs.symlinkSync(fileURLToPath(new URL('./fake-gcloud.mjs', import.meta.url)), path.join(bin, 'gcloud'));
  file = path.join(root, '.cloud.json');
  fs.writeFileSync(file, JSON.stringify({ calls: [], gcp: { accounts: [ME], projects: ['rivera-home'], config: {}, client: true, services: [], images: ['us-central1-docker.pkg.dev/rivera-home/cloud-run-source-deploy/other'], sources: ['run-sources-rivera-home-us-central1/services/other/0.zip'] } }));
  Object.assign(process.env, { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, FAKE_CLOUD: file, GOOGLE_APPLICATION_CREDENTIALS: '/key', CLOUDSDK_CORE_ACCOUNT: 'other@x.example' });
  write('Apps/Booking server/Dockerfile', 'FROM node\n');
  write('Apps/Booking server/server.js', 'listen()');
  write('Apps/Booking server/__init__.py', '');
  write('Apps/Booking server/start.sh', '#!/bin/sh');
  fs.chmodSync(path.join(root, 'Apps/Booking server/start.sh'), 0o755);
  write('Apps/Booking server/.env', 'TOKEN=1');
  write('Apps/Booking server/node_modules/a/index.js', '');
  stranger = 403;
  const services = { ask: async () => ({ status: stranger, location: null, text: '' }), sleep: async () => {} } as unknown as Services;
  deploys = new Deploys({ root, configDir: '.helenite', providers: [cloudrun(services)], icons: () => ({}), flush: async () => {}, changed: () => {}, signIn: signInStore() });
});
afterEach(() => {
  vi.unstubAllGlobals();
  process.env = { ...env };
  fs.rmSync(root, { recursive: true, force: true });
});

describe('a server on Cloud Run', () => {
  it('is a folder with a Dockerfile, with or without an app.md', () => {
    expect(deploys.sources()).toEqual([{ kind: 'server', folder: 'Apps/Booking server', id: 'Booking server', name: 'Booking server' }]);
  });

  it('checks without changing anything, and warns about billing', async () => {
    const c = await deploys.check(request());
    expect(c.costs[0]).toContain('billing account');
    expect(c.notes).toEqual([]);
    expect(c.files.map((f) => f.path)).toEqual(['Dockerfile', '__init__.py', 'server.js', 'start.sh']);
    expect(changed()).toEqual([]);
  });

  it('is private by default: no public access, IAP, and only the named people', async () => {
    const o = await deploys.put(request({ people: [ME, 'ana@x.example'] }));
    expect(service()).toMatchObject({ public: false, iap: true, people: [ME, 'ana@x.example'], invokers: ['serviceAccount:service-4242@gcp-sa-iap.iam.gserviceaccount.com'] });
    const deploy = calls().find((c) => c.includes(' run deploy '))!;
    expect(deploy).toContain('--no-allow-unauthenticated');
    expect(Object.keys(service().files).sort()).toEqual(['Dockerfile', '__init__.py', 'server.js', 'start.sh']);
    expect(service().files['start.sh'].exec).toBe(true);
    expect(o.id).toMatch(/^booking-server-[0-9a-f]{6}$/);
    expect(o.url).toBe(`https://${o.id}-4242.us-central1.run.app`);
    expect(o.todo).toBeUndefined();
    for (const c of calls().filter((x) => !/auth list|config list|projects list/.test(x))) {
      expect(c).toContain(`--account=${ME}`);
      expect(c).toContain('--project=rivera-home');
    }
  });

  it('is open to anyone only when that is picked', async () => {
    stranger = 200;
    await deploys.put(request({ people: null }));
    expect(service()).toMatchObject({ public: true, iap: false, people: [], invokers: [] });
  });

  it('lets nobody in until the OAuth client is made, and says so on the row', async () => {
    set((s) => (s.gcp.client = false));
    const o = await deploys.put(request({ people: [ME, 'ana@x.example'] }));
    expect(service().people).toEqual([]);
    expect(o.todo!.text).toContain('OAuth client');
    set((s) => (s.gcp.client = true));
    await deploys.bringBack(o);
    expect(service().people).toEqual([ME, 'ana@x.example']);
    expect(o.todo).toBeUndefined();
  });

  it('is deleted when a stranger gets in', async () => {
    stranger = 200;
    await expect(deploys.put(request())).rejects.toThrow('A stranger could open');
    expect(cloud().gcp.services).toEqual([]);
  });

  it('changes who can open it, and builds again only when the folder changed', async () => {
    const o = await deploys.put(request({ people: [ME, 'ana@x.example'] }));
    await deploys.setPeople(o, [ME, 'bo@x.example']);
    expect(service().people).toEqual([ME, 'bo@x.example']);
    await deploys.update(o);
    expect(service().builds).toBe(1);
    write('Apps/Booking server/server.js', 'listen(2)');
    expect(deploys.status(o)).toBe('changed');
    await deploys.update(o);
    expect(service().builds).toBe(2);
  });

  it('refuses secrets before anything is made', async () => {
    write('Apps/Booking server/keys/service-account-prod.json', '{}');
    await expect(deploys.put(request())).rejects.toThrow('looks like a secret');
    expect(changed()).toEqual([]);
    expect(deploys.state.all()).toEqual([]);
  });

  it('refuses a Google account Helenite keeps to chosen projects, and runs no command', async () => {
    const message = 'This project’s Google account in Helenite is limited to chosen projects. It reaches only terminals, so Deploy cannot use it, and it will not use another sign-in instead.';
    accounts([{ provider: 'gcp', limited: true }]);
    expect(await deploys.provider('cloudrun').state()).toEqual({ state: 'refused', message });
    await expect(deploys.check(request())).rejects.toThrow(message);
    await expect(deploys.put(request())).rejects.toThrow(message);
    expect(calls()).toEqual([]);
  });

  it('refuses a gcloud that is set to sign in another way', async () => {
    set((s) => (s.gcp.config = { auth: { impersonate_service_account: 'bot@x' } }));
    await expect(deploys.put(request())).rejects.toThrow('impersonate_service_account');
    expect(changed()).toEqual([]);
  });

  it('takes Google’s credential variables away from the tool', () => {
    expect(others({ CLOUDSDK_CORE_PROJECT: 'x', CLOUDSDK_CONFIG: '/c' })).toContain('CLOUDSDK_CORE_PROJECT');
    expect(others({ CLOUDSDK_CONFIG: '/c' })).not.toContain('CLOUDSDK_CONFIG');
  });

  it('Remove deletes only what was made: the service, its images and its source files', async () => {
    const o = await deploys.put(request());
    await deploys.remove(o);
    expect(cloud().gcp.services).toEqual([]);
    expect(cloud().gcp.images).toEqual(['us-central1-docker.pkg.dev/rivera-home/cloud-run-source-deploy/other']);
    expect(cloud().gcp.sources).toEqual(['run-sources-rivera-home-us-central1/services/other/0.zip']);
    expect(calls().filter((c) => /repositories delete|buckets delete/.test(c))).toEqual([]);
    expect(deploys.state.all()).toEqual([]);
  });

  it('removes what a failed build left', async () => {
    set((s) => (s.gcp.buildFails = true));
    await expect(deploys.put(request())).rejects.toThrow('Build failed');
    await deploys.remove(deploys.state.all()[0]!);
    expect(cloud().gcp.images).toHaveLength(1);
    expect(cloud().gcp.sources).toHaveLength(1);
  });

  it('names the bucket gcloud would', () => {
    expect(sourceBucket('example.com:google-x', 'europe-west1')).toBe('run-sources-example_com_elgoog-x-europe-west1');
  });
});
