// A project with one app, and the stand-in for Firebase's tool in place of a cloud account. Fresh for each test.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, vi } from 'vitest';
import type { Deploys as DeploysType, Request } from '../src/deploys';
import { hash } from '../src/local';
import { firebase } from '../src/providers/firebase';
import type { Online } from '../src/providers/types';
import { signInStore } from './sign-in-store';

vi.mock('page:firebase.js', () => ({ default: '/* page script */' }));
vi.mock('page:helenite.css', () => ({ default: '/* styles */' }));
const { Deploys } = await import('../src/deploys');

export const PROJECT = 'rivera-home';
export const DOCS = `projects/${PROJECT}/databases/helenite-apps/documents`;
/** What the tests of one file share. */
export const t = {} as { root: string; deploys: DeploysType; open: 'refuses' | 'answers'; domains: string[] };
let file: string;
const env = { ...process.env };

export const cloud = () => JSON.parse(fs.readFileSync(file, 'utf8'));
export const project = () => cloud().projects[PROJECT];
export const set = (change: (s: any) => void) => { const s = cloud(); change(s); fs.writeFileSync(file, JSON.stringify(s)); };
export const write = (p: string, text: string) => { const abs = path.join(t.root, p); fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, text); };
export const read = (p: string) => (fs.existsSync(path.join(t.root, p)) ? fs.readFileSync(path.join(t.root, p), 'utf8') : null);
export const noteDoc = (o: Online, p: string) => `${DOCS}/apps/${o.id}/notes/${hash(p)}`;
export const onlineText = (o: Online, p: string) => project().docs[noteDoc(o, p)]?.fields.text.stringValue;
export const editOnline = (o: Online, p: string, text: string) => set((s) => {
  s.projects[PROJECT].docs[noteDoc(o, p)] = { name: noteDoc(o, p), updateTime: `t${++s.clock}`, fields: { path: { stringValue: p }, text: { stringValue: text }, readable: { booleanValue: true }, by: { stringValue: 'ana@x.example' } } };
});

export const APP = `---
helenite-app: 1
id: chores
name: Chores
views:
  - { id: main, title: Chores }
vault: { read: ["Chores/**"], write: ["Chores/**"] }
settings:
  greeting: { type: text, default: HELLO-SETTING }
---
`;
export const make = () => new Deploys({ root: t.root, configDir: '.helenite', providers: [firebase], icons: () => ({}), flush: async () => {}, changed: () => {}, signIn: signInStore() });
export const request = (more: Partial<Request> = {}): Request => ({ source: t.deploys.sources()[0]!, provider: 'firebase', account: 'Sam@x.example', project: PROJECT, newProject: false, people: ['sam@x.example', 'ana@x.example'], ...more });

beforeEach(() => {
  t.root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-')));
  const bin = path.join(t.root, '.bin');
  fs.mkdirSync(bin);
  fs.symlinkSync(fileURLToPath(new URL('./fake-firebase.mjs', import.meta.url)), path.join(bin, 'firebase'));
  file = path.join(t.root, '.cloud.json');
  fs.writeFileSync(file, JSON.stringify({ account: 'Sam@x.example', clock: 0, calls: [], projects: { [PROJECT]: { databases: [], sites: [], apps: [], docs: {}, google: null } } }));
  Object.assign(process.env, { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, FAKE_FIREBASE: file });
  t.open = 'refuses';
  t.domains = [];
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.startsWith('https://firestore.googleapis.com/')) return new Response('{}', { status: t.open === 'refuses' ? 403 : 200 });
    if (url.includes('createAuthUri')) return Object.values<any>(cloud().projects).some((p) => p.google) ? Response.json({ authUri: 'https://accounts.google.com/x' }) : Response.json({ error: { message: 'OPERATION_NOT_ALLOWED' } }, { status: 400 });
    if (url.includes('/v1/projects?key=')) return Response.json({ authorizedDomains: t.domains });
    throw new Error(`unexpected request to ${url}`);
  });
  write('Apps/Chores/app.md', APP);
  write('Apps/Chores/view.js', 'export default () => {}; // code');
  write('Chores/Dishes.md', 'SECRET-DISHES');
  write('Private/Diary.md', 'SECRET-DIARY');
  write('.helenite/apps/chores/store.json', '{"seen":"STORED-VALUE"}');
  t.deploys = make();
});
afterEach(() => {
  vi.unstubAllGlobals();
  process.env = { ...env };
});

