#!/usr/bin/env node
// Stands in for the `supabase` tool, version 3: accounts and projects are in the file FAKE_CLOUD names, and SQL goes to the
// Postgres the test runs, at FAKE_POSTGRES. No test reaches an account.
import fs from 'node:fs';
import path from 'node:path';
import { lock } from './cloud-file.mjs';

const file = process.env.FAKE_CLOUD;
process.on('exit', lock(file));
const s = JSON.parse(fs.readFileSync(file, 'utf8'));
const args = process.argv.slice(2);
const save = () => fs.writeFileSync(file, JSON.stringify(s));
const say = (value) => (save(), process.stdout.write(typeof value === 'string' ? value : JSON.stringify(value), () => process.exit(0)), new Promise(() => {}));
const fail = (message, code = 'Failed') => {
  save();
  process.stderr.write('Target: hosted project\n');
  process.stdout.write(JSON.stringify({ _tag: 'Error', error: { code, message } }));
  process.exit(1);
};
const flag = (name) => args[args.indexOf(name) + 1];
s.calls.push(`supabase ${args.join(' ')}`);
for (const name of ['SUPABASE_ACCESS_TOKEN', 'SUPABASE_YES']) if (process.env[name]) fail(`${name} reached the tool`);
if (args[0] === '--version') await say(`${s.version}\n`);
if (flag('--output-format') !== 'json') fail('JSON was not asked for');
if (!s.supabase) fail('Authentication failed: run `supabase login`.', 'WhoamiUnexpectedStatusError');
const remote = args.find((a) => a.startsWith('--remote='))?.slice('--remote='.length);
const at = args.slice(0, 2).join(' ');
if (s.fail && at.startsWith(s.fail)) fail(`${s.fail} failed`);
if (args[0] === 'whoami') await say({ id: '1', email: s.supabase, message: '' });
if (at === 'projects list') {
  const now = structuredClone(s.projects);
  for (const p of s.projects) if (p.status === 'COMING_UP') p.status = 'ACTIVE_HEALTHY';
  await say({ projects: now, message: '' });
}
if (at === 'orgs list') await say({ organizations: s.orgs, message: '' });
if (at === 'projects create') {
  const p = { id: 'newprojectrefabcdefg', ref: 'newprojectrefabcdefg', name: args[2], status: 'COMING_UP', region: flag('--region') };
  s.projects.push(p);
  await say({ ...p, message: 'Created project' });
}
if (!s.projects.some((p) => p.id === remote)) fail(`no project ${remote}`);
if (at === 'projects api-keys') await say({ keys: [{ name: 'anon', type: 'legacy', api_key: 'old' }, { name: 'default', type: 'publishable', api_key: 'sb_publishable_test' }, { name: 'default', type: 'secret', api_key: 'sb_secret_x··········' }], message: '' });
s.functions ??= {};
s.secrets ??= {};
if (at === 'functions list') await say({ functions: Object.keys(s.functions).map((slug) => ({ slug, name: slug })), message: '' });
if (at === 'functions deploy') {
  if (!args.includes('--no-verify-jwt') || !args.includes('--use-api') || !args.includes('--yes')) fail('a flag is missing');
  s.functions[args[2]] = fs.readFileSync(path.resolve(`supabase/functions/${args[2]}/index.ts`), 'utf8');
  await say({ message: 'Deployed' });
}
if (at === 'functions delete') (delete s.functions[args[2]], await say({ message: 'Deleted' }));
if (at === 'secrets set') {
  const [name, ...value] = fs.readFileSync(path.resolve(flag('--env-file')), 'utf8').trim().split('=');
  if (s.failSecret) fail(`could not set ${value.join('=')}`);
  s.secrets[name] = value.join('=');
  await say({ message: 'Finished' });
}
if (at === 'secrets unset') (delete s.secrets[args[2]], await say({ message: 'Finished' }));
if (at === 'db query') {
  if (!args.includes('--yes')) fail('a yes is needed');
  const res = await fetch(process.env.FAKE_POSTGRES, { method: 'POST', body: fs.readFileSync(path.resolve(flag('--file')), 'utf8') });
  if (!res.ok) fail(`unexpected status 400: {"message":"Failed to run sql query: ERROR: P0001: ${(await res.text()).replaceAll('"', "'")}"}`);
  await say(await res.json());
}
fail(`unexpected: ${args.join(' ')}`);
