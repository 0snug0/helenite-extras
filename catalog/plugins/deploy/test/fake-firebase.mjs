#!/usr/bin/env node
// Stands in for Firebase's command-line tool: the same commands and answers, over a JSON file (FAKE_FIREBASE) in place of
// a cloud account. `fail` in that file names a command or MCP tool that answers with an error; `calls` logs what ran.
import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';

const FILE = process.env.FAKE_FIREBASE;
const load = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
const save = (s) => fs.writeFileSync(FILE, JSON.stringify(s, null, 1));
const args = process.argv.slice(2);
const flag = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const cmd = args[0];
const st = load();
st.calls.push(args.join(' '));
save(st);

const answer = (result) => (console.log(JSON.stringify({ status: 'success', result }, null, 2)), process.exit(0));
const refuse = (error) => (console.log(JSON.stringify({ status: 'error', error }, null, 2)), process.exit(1));

if (cmd === 'login:list') console.log(st.account ? `Logged in as ${st.account}` : 'No authorized accounts, run "firebase login"');
else if (cmd === 'mcp') mcp();
else command();

function command() {
  if (st.fail === cmd || st.fail === `${cmd} ${flag('--only')}`) refuse(`${cmd} failed on purpose`);
  if (flag('--account') !== st.account) refuse(`no such account ${flag('--account')}`);
  if (cmd === 'projects:list') answer(Object.keys(st.projects).map((projectId) => ({ projectId, displayName: projectId })));
  if (cmd === 'projects:create') return (st.projects[args[1]] = empty()), save(st), answer({});
  const p = st.projects[flag('--project')];
  if (!p) refuse('no such project');
  const full = `projects/${flag('--project')}`;
  const has = (list, name) => list.some((x) => x.name.endsWith(`/${name}`));
  switch (cmd) {
    case 'firestore:databases:list': return answer(p.databases.map((d) => ({ name: d.name, freeTier: d.freeTier })));
    case 'firestore:databases:delete':
      p.databases = p.databases.filter((d) => !d.name.endsWith(`/${args[1]}`));
      for (const k of Object.keys(p.docs)) if (k.includes(`/databases/${args[1]}/`)) delete p.docs[k];
      break;
    case 'hosting:sites:list': return answer({ sites: p.sites.map(({ name }) => ({ name })) });
    case 'hosting:sites:create': p.sites.push({ name: `${full}/sites/${args[1]}`, files: {} }); break;
    case 'hosting:sites:delete': p.sites = p.sites.filter((s) => !s.name.endsWith(`/${args[1]}`)); break;
    case 'apps:list': return answer(p.apps);
    case 'apps:create': p.apps.push({ appId: `app-${p.apps.length}`, displayName: args[2] }); save(st); return answer(p.apps.at(-1));
    case 'apps:sdkconfig': return answer({ sdkConfig: { projectId: flag('--project'), appId: args[2], apiKey: 'public-key', authDomain: `${flag('--project')}.firebaseapp.com` } });
    case 'deploy': return deploy(p);
    default: refuse(`unknown command ${cmd}`);
  }
  save(st);
  answer({});
}

function deploy(p) {
  const config = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
  const only = flag('--only');
  // As a real project does in its first minutes.
  if (p.settling > 0) p.settling--, save(st), refuse('Caller does not have required permission. Propagation of the new permission may take a few minutes.');
  if (only === 'auth') p.google = config.auth.providers.googleSignIn;
  else if (only === 'firestore:rules') for (const f of config.firestore) {
    const name = `projects/${flag('--project')}/databases/${f.database}`;
    if (!p.databases.some((d) => d.name === name)) p.databases.push({ name, freeTier: !p.databases.length, location: f.location });
    p.databases.find((d) => d.name === name).rules = fs.readFileSync(f.rules, 'utf8');
  }
  else if (only === 'hosting') {
    const site = p.sites.find((s) => s.name.endsWith(`/${config.hosting.site}`));
    if (!site) refuse('no such site');
    const dir = config.hosting.public;
    site.files = Object.fromEntries(fs.readdirSync(dir, { recursive: true }).filter((f) => fs.statSync(path.join(dir, f)).isFile()).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));
    site.config = config.hosting;
  } else refuse(`unknown target ${only}`);
  save(st);
  answer({});
}

function empty() {
  return { settling: 2, databases: [], sites: [], apps: [], docs: {}, google: null };
}

function mcp() {
  const project = JSON.parse(fs.readFileSync('.firebaserc', 'utf8')).projects.default;
  const send = (m) => process.stdout.write(`${JSON.stringify(m)}\n`);
  createInterface({ input: process.stdin }).on('line', (line) => {
    const m = JSON.parse(line);
    if (m.id === undefined) return;
    if (m.method === 'initialize') return send({ jsonrpc: '2.0', id: m.id, result: { capabilities: {} } });
    const s = load();
    const { name, arguments: a } = m.params;
    s.calls.push(`mcp ${name} ${a.document?.name ?? a.name ?? a.collectionId ?? ''}`);
    const text = (t, isError) => (save(s), send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: t }], isError } }));
    if (s.fail === name || (s.fail && a.document?.name.includes(s.fail))) return text(`${name} failed on purpose`, true);
    if (name === 'firebase_get_environment') return text(`# Environment\nAuthenticated User: ${s.account}\nActive Project ID: ${project}\nBilling Enabled: ${s.projects[project].billing ? 'Yes' : 'No'}`);
    const { docs } = s.projects[project];
    const doc = a.document?.name ?? a.name;
    const want = a.currentDocument;
    if (want && (want.exists === false ? docs[doc] : docs[doc]?.updateTime !== want.updateTime)) return text('FAILED_PRECONDITION: the stored version does not match the required base version', true);
    if (name === 'firestore_update_document') return (docs[doc] = { name: doc, fields: a.document.fields, updateTime: `t${++s.clock}` }), text(JSON.stringify(docs[doc]));
    if (name === 'firestore_delete_document') return delete docs[doc], text('{}');
    if (name === 'firestore_get_document') return docs[doc] ? text(JSON.stringify(docs[doc])) : text('NOT_FOUND: no such document', true);
    const at = `${a.parent}/${a.collectionId}/`;
    const found = Object.values(docs).filter((d) => d.name.startsWith(at) && !d.name.slice(at.length).includes('/'));
    const from = Number(a.pageToken ?? 0);
    const documents = found.slice(from, from + 2); // Small pages, so that reading on is tested.
    text(JSON.stringify({ ...(documents.length ? { documents } : {}), ...(from + 2 < found.length ? { nextPageToken: String(from + 2) } : {}) }));
  });
}
