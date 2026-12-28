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
for (const name of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']) if (process.env[name]) fail(`${name} reached the tool`);

if (args[0] === 'whoami') {
  save();
  process.stdout.write(JSON.stringify(s.email ? { loggedIn: true, email: s.email, accounts: s.accounts } : { loggedIn: false }));
  process.exit(s.email ? 0 : 1);
}
const config = JSON.parse(fs.readFileSync(path.resolve(args[args.indexOf('--config') + 1]), 'utf8'));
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
  walk(path.resolve(config.assets.directory), '');
  s.workers[config.name] = { config, files, script: config.main ? fs.readFileSync(path.resolve(config.main), 'utf8') : null };
  // Without a terminal the real one takes a domain from whatever had it.
  for (const r of config.routes ?? []) s.domains[r.pattern] = config.name;
} else if (args[0] === 'delete') {
  if (!s.workers[args[1]]) fail('This Worker does not exist on your account.');
  delete s.workers[args[1]];
} else fail(`unexpected: ${args.join(' ')}`);
save();
