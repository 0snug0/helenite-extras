#!/usr/bin/env node
// Stands in for the `aws` tool: profiles and Amplify apps are in the file FAKE_CLOUD names, so no test reaches an account.
// An upload goes to the test's own server, at FAKE_UPLOAD, which writes it next to that file.
import fs from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { lock } from './cloud-file.mjs';

const file = process.env.FAKE_CLOUD;
process.on('exit', lock(file));
const s = JSON.parse(fs.readFileSync(file, 'utf8'));
const args = process.argv.slice(2);
const save = () => fs.writeFileSync(file, JSON.stringify(s));
const say = (value) => (save(), process.stdout.write(typeof value === 'string' ? value : JSON.stringify(value)), process.exit(0));
const fail = (text, code = 254) => (save(), process.stderr.write(`\n${text}\n`), process.exit(code));
const error = (name, op) => fail(`An error occurred (${name}) when calling the ${op} operation: ${name}`);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
s.calls.push(`aws ${args.join(' ')}`);
for (const k of Object.keys(process.env)) if (/^AWS_(ACCESS_KEY|SECRET|SESSION|PROFILE|DEFAULT_PROFILE|REGION|DEFAULT_REGION|ENDPOINT)/.test(k)) fail(`${k} reached the tool`);
const { profiles } = s.aws;
if (args[0] === 'configure' && args[1] === 'list-profiles') say(Object.keys(profiles).map((p) => `${p}\n`).join(''));
const name = flag('--profile');
if (!name) fail('No profile was named.');
const profile = profiles[name] ?? fail(`The config profile (${name}) could not be found`, 253);
if (args[0] === 'configure' && args[1] === 'get') profile.region ? say(`${profile.region}\n`) : fail('', 1);
if (!flag('--region') || flag('--output') !== 'json') fail('No region was named, or JSON was not asked for.');
if (profile.expired) fail('Error loading SSO Token: Token for x does not exist', 255);
if (args[0] === 'sts') say({ UserId: 'U', Account: profile.account, Arn: `arn:aws:iam::${profile.account}:user/sam` });
if (args[0] !== 'amplify') fail(`unexpected: ${args.join(' ')}`);
const command = args[1];
if (s.fail === command) error('InternalFailureException', command);
const here = (a) => a.account === profile.account && a.region === flag('--region');
const app = s.aws.apps.find((a) => a.appId === flag('--app-id') && here(a));
const shown = (a) => ({ appId: a.appId, name: a.name, defaultDomain: `${a.appId}.amplifyapp.com` });
if (command === 'list-apps') say({ apps: s.aws.apps.filter(here).map(shown) });
if (command === 'create-app') {
  if (flag('--platform') !== 'WEB') fail('platform');
  const made = { appId: `d${(s.aws.seq = (s.aws.seq ?? 0) + 1)}abc`, name: flag('--name'), account: profile.account, region: flag('--region'), rules: flag('--custom-rules'), headers: flag('--custom-headers'), tags: flag('--tags'), jobs: {} };
  s.aws.apps.push(made);
  say({ app: shown(made) });
}
if (!app) error('NotFoundException', command);
if (command === 'get-app') say({ app: shown(app) });
if (command === 'update-app') {
  app.rules = flag('--custom-rules') ?? app.rules;
  app.headers = flag('--custom-headers') ?? app.headers;
  say({ app: shown(app) });
}
if (command === 'delete-app') {
  s.aws.apps = s.aws.apps.filter((a) => a !== app);
  say({ app: shown(app) });
}
if (flag('--branch-name') !== 'main') fail('branch');
if (command === 'get-branch') app.branch ? say({ branch: { branchName: 'main' } }) : error('NotFoundException', command);
if (command === 'create-branch') {
  if (!args.includes('--no-enable-auto-build')) fail('auto build');
  app.branch = true;
  say({ branch: { branchName: 'main' } });
}
if (!app.branch) error('NotFoundException', command);
const job = app.jobs[flag('--job-id')];
if (command === 'create-deployment') {
  if (Object.values(app.jobs).some((j) => j === 'CREATED')) error('BadRequestException', command);
  const id = String(Object.keys(app.jobs).length + 1);
  app.jobs[id] = 'CREATED';
  say({ jobId: id, zipUploadUrl: `${process.env.FAKE_UPLOAD}/${app.appId}` });
}
if (!job) error('NotFoundException', command);
if (command === 'stop-job') {
  app.jobs[flag('--job-id')] = 'CANCELLED';
  say({});
}
if (command === 'start-deployment') {
  const zip = fs.readFileSync(`${file}.${app.appId}.zip`);
  // The central directory, as a reader of zip files goes through it.
  let at = zip.readUInt32LE(zip.length - 6);
  app.files = {};
  for (let i = 0; i < zip.readUInt16LE(zip.length - 12); i++) {
    const [size, len, local] = [zip.readUInt32LE(at + 20), zip.readUInt16LE(at + 28), zip.readUInt32LE(at + 42)];
    const path = zip.toString('utf8', at + 46, at + 46 + len);
    const from = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    app.files[path] = inflateRawSync(zip.subarray(from, from + size)).toString();
    at += 46 + len;
  }
  app.jobs[flag('--job-id')] = 'RUNNING';
  say({ jobSummary: { jobId: flag('--job-id'), status: 'PENDING' } });
}
if (command === 'get-job') {
  const status = s.aws.ends ?? 'SUCCEED';
  app.jobs[flag('--job-id')] = status;
  say({ job: { summary: { status } } });
}
fail(`unexpected: ${args.join(' ')}`);
