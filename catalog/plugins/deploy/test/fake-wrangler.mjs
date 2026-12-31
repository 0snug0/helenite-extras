#!/usr/bin/env node
// Stands in for Cloudflare's `wrangler`: the Workers are in the file FAKE_CLOUDFLARE names, so no test reaches an account.
import fs from 'node:fs';
import path from 'node:path';

const file = process.env.FAKE_CLOUDFLARE;
const s = JSON.parse(fs.readFileSync(file, 'utf8'));
const args = process.argv.slice(2);
const save = () => fs.writeFileSync(file, JSON.stringify(s));
const fail = (text) => {
  save();
  process.stderr.write(`\n✘ [ERROR] ${text}\n\n\nIf you think this is a bug then please create an issue\n`);
  process.exit(1);
};
s.calls.push(`wrangler ${args.join(' ')}`);
if (process.env.CLOUDFLARE_API_TOKEN) fail('CLOUDFLARE_API_TOKEN reached the tool');
const named = process.env.CLOUDFLARE_ACCOUNT_ID;
if (named && !s.accounts.some((a) => a.id === named)) fail('An account that is not signed in reached the tool');

if (args[0] === 'whoami') {
  save();
  process.stdout.write(JSON.stringify(s.email ? { loggedIn: true, email: s.email, accounts: s.accounts } : { loggedIn: false }));
  process.exit(s.email ? 0 : 1);
}
if (args[0] === 'auth') {
  if (s.oldWrangler) fail(`Unknown arguments: ${args.slice(1).join(', ')}, auth`);
  if (!s.email) fail('Not logged in. Please run `wrangler login` to authenticate.');
  if (process.env.WRANGLER_WRITE_LOGS !== 'false') fail('The sign-in would be in a log.');
  save();
  process.stdout.write(JSON.stringify({ type: 'oauth', token: s.oddToken ? undefined : 'WRANGLERS-SIGN-IN' }));
  process.exit(s.oddToken ? 1 : 0);
}
const config = JSON.parse(fs.readFileSync(path.resolve(args[args.indexOf('--config') + 1]), 'utf8'));
const command = args.slice(0, args.findIndex((a) => a.startsWith('--'))).join(' ');
const say = (text) => (save(), process.stdout.write(text), process.exit(0));
/** As Wrangler prints an answer of Cloudflare's that is an error. */
const refuse = (why, code) => fail(`A request to the Cloudflare API (/accounts/x) failed.\n\n  ${why} [code: ${code}]`);
Object.assign(s, { d1: s.d1 ?? {}, r2: s.r2 ?? [], secrets: s.secrets ?? {} });
if (s.failOn && command.startsWith(s.failOn)) refuse('Something went wrong.', 10000);
if (command === 'secret list') {
  if (!s.workers[config.name]) fail(`Worker "${config.name}" not found.\n\nIf this is a new Worker, run \`wrangler deploy\` first to create it.`);
  say(JSON.stringify(Object.keys(s.secrets).map((name) => ({ name, type: 'secret_text' })), null, 2));
}
if (command.startsWith('secret put ')) {
  const value = fs.readFileSync(0, 'utf8').trimEnd();
  if (s.failSecret) fail(`Could not save "${value}". [code: 10021]`);
  // The real one makes an empty Worker when there is none.
  s.workers[config.name] ??= { config, files: {}, script: '' };
  s.secrets[args[2]] = `kept, ${value.length} long`;
  say('Success! Uploaded secret\n');
}
if (command === 'secret bulk') {
  const values = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (s.failSecret === true || s.failSecret === config.name) fail(`Could not save ${JSON.stringify(values)}. [code: 10021]`);
  if (!s.workers[config.name]) fail('That would make an empty Worker.');
  for (const [name, value] of Object.entries(values)) {
    if (value === null && !(name in s.secrets)) fail(`${name} is not there`);
    if (value === null) delete s.secrets[name];
    // Who may sign in is no secret of the tests.
    else s.secrets[name] = name === 'SIGN_IN_PEOPLE' ? value : `kept, ${value.length} long`;
  }
  s.calls.push(`set ${Object.keys(values).join(' ')}`);
  say('Finished processing secrets file\n');
}
if (command.startsWith('secret delete ')) (delete s.secrets[args[2]], say('Success! Deleted secret\n'));
if (command === 'd1 list') say(JSON.stringify(Object.entries(s.d1).map(([name, d]) => ({ uuid: d.id, name })), null, 2));
if (command.startsWith('d1 create ')) {
  if (s.d1[args[2]]) fail('A database with that name already exists');
  s.d1[args[2]] = { id: `id-of-${args[2]}`, applied: [] };
  say('Successfully created DB\n');
}
if (command.startsWith('d1 delete ')) {
  if (!args.includes('--skip-confirmation')) fail('a yes is needed');
  if (!s.d1[args[2]]) fail(`Couldn't find DB with name '${args[2]}'`);
  delete s.d1[args[2]];
  say('Deleted\n');
}
if (command.startsWith('d1 migrations apply ')) {
  const db = config.d1_databases.find((d) => d.database_name === args[3]);
  if (!args.includes('--remote')) fail('That would change a local copy.');
  if (s.d1[args[3]]?.id !== db.database_id) fail("Couldn't find that database.");
  const { applied } = s.d1[args[3]];
  for (const f of fs.readdirSync(db.migrations_dir).filter((n) => n.endsWith('.sql')).sort()) if (!applied.includes(f)) applied.push(f);
  say('Migrations applied\n');
}
if (args[0] === 'r2') {
  // The real one does not read the settings file here, so with several accounts it cannot tell which.
  if (!named) fail('More than one account available but unable to select one in non-interactive mode.');
  if (s.r2Off) refuse('Please enable R2 through the Cloudflare Dashboard.', 10042);
  if (command === 'r2 bucket list') say(`Listing buckets...\n${s.r2.slice(0, 20).map((name) => `name:           ${name}\ncreation_date:  2026-01-01T00:00:00.000Z`).join('\n\n')}\n`);
  if (command.startsWith('r2 bucket info ')) s.r2.includes(args[3]) ? say(JSON.stringify({ name: args[3] })) : refuse('The specified bucket does not exist.', 10006);
  if (command.startsWith('r2 bucket create ')) {
    if (s.r2.includes(args[3])) refuse('The bucket you tried to create already exists.', 10004);
    s.r2.push(args[3]);
    say('Created bucket\n');
  }
}
if (args[0] === 'deploy') {
  if (s.failDeploy && s.failDeploy === s.calls.filter((c) => c.startsWith('wrangler deploy')).length) fail('Uploading failed.');
  const files = {};
  const walk = (dir, rel) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(dir, r);
      else files[r] = fs.readFileSync(path.join(dir, r), 'utf8');
    }
  };
  if (config.assets) walk(path.resolve(config.assets.directory), '');
  s.workers[config.name] = { config, files, script: config.main ? fs.readFileSync(path.resolve(config.main), 'utf8') : null };
  // Without a terminal the real one takes a domain from whatever had it.
  for (const r of config.routes ?? []) s.domains[r.pattern] = config.name;
  const out = process.env.WRANGLER_OUTPUT_FILE_PATH;
  if (out) fs.writeFileSync(out, `${JSON.stringify({ type: 'wrangler-session', version: 1 })}\n${JSON.stringify({ type: 'deploy', version: 1, worker_name: config.name, targets: [`${config.name}.rivera.workers.dev`] })}\n`);
} else if (args[0] === 'delete') {
  if (!s.workers[args[1]]) fail('This Worker does not exist on your account.');
  delete s.workers[args[1]];
  s.secrets = {};
} else fail(`unexpected: ${args.join(' ')}`);
save();
