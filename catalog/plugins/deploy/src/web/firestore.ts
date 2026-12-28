// WebDb over Cloud Firestore. The rules (providers/firebase-rules.ts) decide what is allowed; this only asks.
import {
  collection, deleteDoc, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, setDoc, where, type Firestore, type Timestamp,
} from 'firebase/firestore/lite';
import { mayRead } from '../paths';
import type { WebConfig, WebDb } from './db';

/** A document's id: its path or key can hold a slash, which an id cannot. */
export async function docId(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function firestoreDb(db: Firestore, app: string, email: string): WebDb {
  const root = `apps/${app}`;
  const stamp = () => ({ by: email.toLowerCase(), at: serverTimestamp() });
  let config: Promise<WebConfig> | null = null;
  const readConfig = () =>
    (config ??= getDoc(doc(db, `${root}/config/app`)).then((d) => {
      const c = d.data();
      if (!c) throw new Error('This app is not fully online yet.');
      return { name: c.name, read: c.read, write: c.write, settings: JSON.parse(c.settings) };
    }));
  return {
    config: readConfig,
    async notes() {
      const found = await getDocs(query(collection(db, `${root}/notes`), where('readable', '==', true)));
      return found.docs.map((d) => ({ path: d.get('path'), text: d.get('text'), mtime: (d.get('at') as Timestamp).toMillis() }));
    },
    async change(path, change) {
      const ref = doc(db, `${root}/notes/${await docId(path)}`);
      const { read } = await readConfig();
      const readable = mayRead(read, path);
      // A path the app may write but not read: the rules would refuse to say what is there.
      if (!readable) return setDoc(ref, { path, text: await change(null), readable, ...stamp() });
      await runTransaction(db, async (t) => {
        const now = await t.get(ref);
        t.set(ref, { path, text: await change(now.exists() ? now.get('text') : null), readable, ...stamp() });
      });
    },
    async stored() {
      const all = await getDocs(collection(db, `${root}/store`));
      return Object.fromEntries(all.docs.map((d) => [d.get('key'), JSON.parse(d.get('value'))]));
    },
    async store(key, value) {
      await setDoc(doc(db, `${root}/store/${await docId(key)}`), { key, value: JSON.stringify(value ?? null), ...stamp() });
    },
    async unstore(key) {
      await deleteDoc(doc(db, `${root}/store/${await docId(key)}`));
    },
  };
}
