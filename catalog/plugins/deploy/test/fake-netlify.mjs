#!/usr/bin/env node
// Stands in for the `netlify` tool: the sites are in the file FAKE_CLOUD names, so no test reaches an account.
import fs from 'node:fs';
import path from 'node:path';
import { lock } from './cloud-file.mjs';

const file = process.env.FAKE_CLOUD;
process.on('exit', lock(file));
const s = JSON.parse(fs.readFileSync(file, 'utf8'));
const args = process.argv.slice(2);
const save = () => fs.writeFileSync(file, JSON.stringify(s));
const say = (value, code = 0) => (save(), process.stdout.write(value === undefined ? '' : JSON.stringify(value, null, 2)), process.exit(code));
const fail = (text) => (save(), process.stderr.write(` ›   Error: ${text}\n`), process.exit(1));
s.calls.push(`netlify ${args.join(' ')}`);
if (process.env.NETLIFY_AUTH_TOKEN) fail('NETLIFY_AUTH_TOKEN reached the tool');
if (args[0] === 'status') {
  if (!s.netlify) say({ loggedIn: false, linked: false, account: null, siteData: null, error: { code: 'NOT_LOGGED_IN' } }, 1);
  process.stderr.write(" ›   Error: You don't appear to be in a folder that is linked to a project\n");
  say({ loggedIn: true, linked: false, account: { Name: 'Sam', Email: s.netlify, Teams: s.teams.map((t) => t.name) }, siteData: null, error: { code: 'NOT_LINKED' } }, 1);
}
if (!s.netlify) fail('Authentication required.');
if (args[0] === 'api') {
  const data = JSON.parse(args[args.indexOf('--data') + 1]);
  if (s.fail === args[1]) fail(`${args[1]} failed`);
  const one = s.sites.find((x) => x.id === data.site_id);
  const shown = (x) => ({ id: x.id, name: x.name, published_deploy: x.deploy ? { id: x.deploy } : null });
  if (args[1] === 'listAccountsForUser') say(s.teams);
  if (args[1] === 'listSites') say(s.sites.filter((x) => x.name.includes(data.name)).map(shown));
  if (args[1] === 'getSite') one ? say(shown(one)) : fail('Not Found');
  if (args[1] === 'createSiteInTeam') {
    if (!s.teams.some((t) => t.slug === data.account_slug)) fail('Not Found');
    if (s.sites.some((x) => x.name === data.body.name)) fail('Unprocessable Entity');
    const made = { id: `site-${s.sites.length + 1}`, name: data.body.name, team: data.account_slug };
    s.sites.push(made);
    say(shown(made), 0);
  }
  if (args[1] === 'deleteSite') {
    if (!one) fail('Not Found');
    s.sites = s.sites.filter((x) => x !== one);
    say(undefined);
  }
}
if (args[0] === 'deploy') {
  if (!args.includes('--no-build') || !args.includes('--prod') || !args.includes('--json')) fail('a flag is missing');
  if (s.fail === 'deploy') fail('Uploading failed.');
  const one = s.sites.find((x) => x.id === args[args.indexOf('--site') + 1]) ?? fail('Not Found');
  const dir = path.resolve(args[args.indexOf('--dir') + 1]);
  one.files = Object.fromEntries(fs.readdirSync(dir, { withFileTypes: true, recursive: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)).map((f) => [path.relative(dir, f), fs.readFileSync(f, 'utf8')]));
  one.deploy = `deploy-${(s.deploys = (s.deploys ?? 0) + 1)}`;
  say({ site_id: one.id, site_name: one.name, deploy_id: one.deploy, url: `https://${one.name}.netlify.app` });
}
fail(`unexpected: ${args.join(' ')}`);
