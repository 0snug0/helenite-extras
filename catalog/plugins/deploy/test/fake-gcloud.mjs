#!/usr/bin/env node
// Stands in for `gcloud`: services, images, source files and IAP policies are in the file FAKE_CLOUD names, so no test
// reaches an account.
import fs from 'node:fs';
import path from 'node:path';
import { lock } from './cloud-file.mjs';

const file = process.env.FAKE_CLOUD;
process.on('exit', lock(file));
const s = JSON.parse(fs.readFileSync(file, 'utf8'));
const g = s.gcp;
const args = process.argv.slice(2);
const save = () => fs.writeFileSync(file, JSON.stringify(s));
const say = (value = {}) => (save(), process.stdout.write(JSON.stringify(value)), process.exit(0));
const fail = (text) => (save(), process.stderr.write(`ERROR: (gcloud) ${text}\n`), process.exit(1));
const flag = (name) => args.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1);
const words = args.filter((a) => !a.startsWith('--'));
const cmd = (n) => words.slice(0, n).join(' ');
s.calls.push(`gcloud ${args.join(' ')}`);
for (const k of Object.keys(process.env)) if (/^(GOOGLE_|GCLOUD_|CLOUDSDK_(AUTH|CORE_(ACCOUNT|PROJECT)))/.test(k)) fail(`${k} reached the tool`);

if (cmd(2) === 'auth list') say(g.accounts.map((account) => ({ account, status: 'ACTIVE' })));
if (cmd(2) === 'config list') say(g.config);
const account = flag('--account');
if (!g.accounts.includes(account)) fail('No account was named.');
if (cmd(2) === 'projects list') say(g.projects.map((p) => ({ projectId: p, name: p, lifecycleState: 'ACTIVE' })));
const project = flag('--project');
if (!g.projects.includes(project)) fail('No project was named.');
if (s.fail && args.join(' ').includes(s.fail)) fail('INTERNAL: something broke');
if (cmd(2) === 'projects describe') say({ projectNumber: '4242' });
if (cmd(2) === 'services enable') say();
if (cmd(3) === 'services identity create') say();
if (cmd(3) === 'iap settings get') say(g.client ? { accessSettings: { oauthSettings: { clientId: 'x' } } } : {});

if (cmd(4) === 'artifacts docker images delete') {
  const image = words[4];
  if (!args.includes('--delete-tags') || !g.images.includes(image)) fail('NOT_FOUND: image');
  g.images = g.images.filter((i) => i !== image);
  say();
}
if (cmd(2) === 'storage rm') {
  const prefix = words[2].replace('gs://', '').replace(/\*\*$/, '');
  if (!/\/services\/[^/]+\/$/.test(prefix)) fail(`would delete too much: ${words[2]}`);
  const left = g.sources.filter((o) => !o.startsWith(prefix));
  if (left.length === g.sources.length) fail('The following URLs matched no objects or files');
  g.sources = left;
  say();
}
const region = flag('--region');
if (!region) fail('No region was named.');
const service = () => g.services.find((x) => x.name === name && x.project === project && x.region === region);
let name = flag('--service') ?? words[3];
const need = () => service() ?? fail(`NOT_FOUND: Cannot find service [${name}]`);

if (cmd(2) === 'run deploy') {
  name = words[2];
  const source = flag('--source');
  const files = {};
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(source, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(r);
      else files[r] = { text: fs.readFileSync(path.join(source, r), 'utf8'), exec: !!(fs.statSync(path.join(source, r)).mode & 0o111) };
    }
  };
  walk('');
  g.sources.push(`run-sources-${project}-${region}/services/${name}/${g.sources.length}.zip`);
  g.images.push(`${region}-docker.pkg.dev/${project}/cloud-run-source-deploy/${name}`);
  if (g.buildFails) fail('Build failed');
  const old = service();
  const made = old ?? { name, project, region, invokers: [], people: [] };
  Object.assign(made, { files, builds: (made.builds ?? 0) + 1, public: args.includes('--allow-unauthenticated'), iap: args.includes('--iap'), source: g.sources.at(-1) });
  if (!old) g.services.push(made);
  say();
}
if (cmd(3) === 'run services describe') {
  const x = need();
  say({ status: { url: `https://${x.name}-4242.${x.region}.run.app` }, metadata: { annotations: { 'run.googleapis.com/build-source-location': `gs://${x.source}#1` } } });
}
if (cmd(3) === 'run services add-iam-policy-binding') {
  need().invokers.push(flag('--member'));
  say();
}
if (cmd(3) === 'run services delete') {
  const x = need();
  g.services = g.services.filter((y) => y !== x);
  say();
}
if (words[0] === 'iap') {
  const x = need();
  if (words[2] === 'get-iam-policy') say({ bindings: x.people.length ? [{ role: 'roles/iap.httpsResourceAccessor', members: x.people.map((p) => `user:${p}`) }] : [] });
  const email = flag('--member').replace('user:', '');
  if (words[2] === 'add-iam-policy-binding') x.people.push(email);
  else x.people = x.people.filter((p) => p !== email);
  say();
}
fail(`unexpected: ${args.join(' ')}`);
