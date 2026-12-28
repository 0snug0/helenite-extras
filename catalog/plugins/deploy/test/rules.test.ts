// The access rules, in Google's own Firestore emulator, asked by the same code the web page runs.
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, serverTimestamp, setDoc, type Firestore } from 'firebase/firestore/lite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { patternSource } from '../src/paths';
import { RULES } from '../src/providers/firebase-rules';
import { docId, firestoreDb } from '../src/web/firestore';

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const PROJECT = 'demo-deploy';
const BASE = `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;
const apps: FirebaseApp[] = [];

/** A visitor as Firebase describes them: `null` is someone who has not signed in. */
function visitor(token: Record<string, unknown> | null): Firestore {
  const app = initializeApp({ projectId: PROJECT, apiKey: 'none' }, `v${apps.length}`);
  apps.push(app);
  const db = getFirestore(app);
  const [host, port] = HOST!.split(':');
  connectFirestoreEmulator(db, host!, Number(port), token ? { mockUserToken: { sub: 'u', ...token } as never } : {});
  return db;
}
const google = (email: string, more: Record<string, unknown> = {}) =>
  visitor({ email, email_verified: true, firebase: { sign_in_provider: 'google.com', identities: {} }, ...more });

/** As this plugin writes: past the rules. */
async function admin(path: string, fields: Record<string, unknown>): Promise<void> {
  const res = await fetch(`${BASE}/${path}`, { method: 'PATCH', headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ fields }) });
  if (!res.ok) throw new Error(await res.text());
}
const s = (stringValue: string) => ({ stringValue });
async function online(app: string, people: string[], read: string[], write: string[]): Promise<void> {
  await admin(`apps/${app}`, { people: { arrayValue: { values: people.map(s) } }, read: s(patternSource(read)), write: s(patternSource(write)) });
  await admin(`apps/${app}/config/app`, { name: s(app), settings: s('{}'), read: s(patternSource(read)), write: s(patternSource(write)) });
}
async function note(app: string, path: string, text: string, readable = true): Promise<void> {
  await admin(`apps/${app}/notes/${await docId(path)}`, { path: s(path), text: s(text), readable: { booleanValue: readable }, by: s('sam@x.example'), at: { timestampValue: new Date().toISOString() } });
}
const refused = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: 'permission-denied' });

describe.skipIf(!HOST)('Firestore rules', () => {
  beforeAll(async () => {
    const res = await fetch(`http://${HOST}/emulator/v1/projects/${PROJECT}:securityRules`, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: RULES }] } }) });
    if (!res.ok) throw new Error(await res.text());
  });
  beforeEach(async () => {
    await fetch(`http://${HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' });
    await online('chores', ['ana@x.example'], ['Chores/**'], ['Chores/**', 'Inbox/*.md']);
    await online('trips', ['bo@x.example'], ['Trips/**'], ['Trips/**']);
    await note('chores', 'Chores/Dishes.md', 'dishes');
    await note('trips', 'Trips/Rome.md', 'rome');
  });
  afterAll(() => Promise.all(apps.map((a) => deleteApp(a))));

  it('lets a listed person read and write', async () => {
    const db = firestoreDb(google('Ana@x.example'), 'chores', 'Ana@x.example');
    expect((await db.config()).name).toBe('chores');
    expect((await db.notes()).map((n) => [n.path, n.text])).toEqual([['Chores/Dishes.md', 'dishes']]);
    await db.change('Chores/Dishes.md', (t) => `${t}, done`);
    await db.change('Chores/New/Mop.md', () => 'mop');
    await db.change('Inbox/Idea.md', () => 'idea');
    expect((await db.notes()).map((n) => n.text).sort()).toEqual(['dishes, done', 'mop']);
    await db.store('a/b', { n: 1 });
    expect(await db.stored()).toEqual({ 'a/b': { n: 1 } });
    await db.unstore('a/b');
    expect(await db.stored()).toEqual({});
  });

  const strangers: [string, () => Firestore][] = [
    ['someone not signed in', () => visitor(null)],
    ['an unlisted email', () => google('eve@x.example')],
    ['someone listed for another app', () => google('bo@x.example')],
    ['an unverified email', () => google('ana@x.example', { email_verified: false })],
    ['a listed email from a password sign-in', () => google('ana@x.example', { firebase: { sign_in_provider: 'password', identities: {} } })],
    ['a sign-in with no email', () => visitor({ email_verified: true, firebase: { sign_in_provider: 'google.com', identities: {} } })],
  ];
  it.each(strangers)('refuses %s everywhere', async (_who, make) => {
    const raw = make();
    const db = firestoreDb(raw, 'chores', 'ana@x.example');
    const id = await docId('Chores/Dishes.md');
    await refused(db.config());
    await refused(db.notes());
    await refused(getDoc(doc(raw, `apps/chores/notes/${id}`)));
    await refused(setDoc(doc(raw, `apps/chores/notes/${id}`), { path: 'Chores/Dishes.md', text: 'x', readable: true, by: 'ana@x.example', at: serverTimestamp() }));
    await refused(db.stored());
    await refused(db.store('k', 1));
    await refused(getDoc(doc(raw, 'apps/chores')));
  });

  const put = async (raw: Firestore, path: string, more: Record<string, unknown> = {}, id?: string) =>
    setDoc(doc(raw, `apps/chores/notes/${id ?? (await docId(path))}`), { path, text: 'x', readable: path.startsWith('Chores/'), by: 'ana@x.example', at: serverTimestamp(), ...more });

  it.each([
    'Private/Diary.md', 'Trips/Rome.md', 'Chores.md', 'Inbox/deep/a.md', 'Chores/a.txt', 'Chores/.hidden.md', 'Chores/.x/a.md',
    'Chores/../Private/a.md', '../Chores/a.md', '/Chores/a.md', 'Chores//a.md', 'Chores\\a.md', 'Chores/a\nb.md', '.helenite/Chores/a.md',
    'Chores/key.creds.md', 'Chores/CLAUDE.md', 'Chores/x/agents.md', 'Chores/app.md', 'Chores/skill.MD', 'xChores/a.md',
  ])('refuses a write to %j', async (path) => {
    await refused(put(google('ana@x.example'), path));
  });

  it('refuses a note that lies about itself', async () => {
    const ana = google('ana@x.example');
    await put(ana, 'Chores/ok.md');
    await refused(put(ana, 'Chores/a.md', {}, await docId('Chores/Dishes.md')));
    await refused(put(ana, 'Inbox/a.md', { readable: true }));
    await refused(put(ana, 'Chores/a.md', { readable: false }));
    await refused(put(ana, 'Chores/a.md', { by: 'bo@x.example' }));
    await refused(put(ana, 'Chores/a.md', { at: new Date(0) }));
    await refused(put(ana, 'Chores/a.md', { extra: 1 }));
    await refused(put(ana, 'Chores/a.md', { text: 5 }));
    await refused(put(ana, 'Chores/a.md', { text: 'x'.repeat(900_001) }));
  });

  it('keeps the list of people, the settings and deleting to this plugin', async () => {
    const ana = google('ana@x.example');
    await refused(getDoc(doc(ana, 'apps/chores')));
    await refused(getDocs(collection(ana, 'apps')));
    await refused(setDoc(doc(ana, 'apps/chores'), { people: ['eve@x.example'] }));
    await refused(setDoc(doc(ana, 'apps/mine'), { people: ['ana@x.example'] }));
    await refused(setDoc(doc(ana, 'apps/chores/config/app'), { read: '.*' }));
    await refused(deleteDoc(doc(ana, `apps/chores/notes/${await docId('Chores/Dishes.md')}`)));
    await refused(getDocs(collection(ana, 'apps/chores/notes')));
    await refused(getDoc(doc(ana, 'elsewhere/x')));
  });

  it('hides a written note that is not for reading, and one the app no longer reads', async () => {
    const ana = google('ana@x.example');
    await note('chores', 'Inbox/Old.md', 'secret', false);
    await refused(getDoc(doc(ana, `apps/chores/notes/${await docId('Inbox/Old.md')}`)));
    await note('chores', 'Private/Diary.md', 'secret', true);
    await refused(getDoc(doc(ana, `apps/chores/notes/${await docId('Private/Diary.md')}`)));
  });

  it('shuts a person out as soon as they are off the list', async () => {
    const db = firestoreDb(google('ana@x.example'), 'chores', 'ana@x.example');
    await db.notes();
    await online('chores', [], ['Chores/**'], ['Chores/**']);
    await refused(db.notes());
    await refused(db.change('Chores/Dishes.md', () => 'x'));
  });
});
