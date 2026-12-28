// The page of an app on Firebase: sign in with Google, then run the app over the data the rules let that person see.
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore/lite';
import type { PageConfig, WebConfig } from './db';
import { firestoreDb } from './firestore';
import { gate, readPage, runApp } from './gate';

interface FirebasePage extends PageConfig {
  database: string;
  firebase: Record<string, string>;
}

const { page, root } = readPage<FirebasePage>();
const firebase = initializeApp(page.firebase);
const auth = getAuth(firebase);
let running: string | null = null;

function explain(e: { code?: string; message?: string }): string {
  if (/popup-closed|cancelled-popup/.test(String(e?.code))) return '';
  if (e?.code === 'auth/unauthorized-domain') return 'Sign-in is not set up for this address yet. Tell the person who shared this app.';
  if (e?.code === 'auth/popup-blocked') return 'The browser blocked the sign-in window. Allow it, then try again.';
  if (e?.code === 'auth/network-request-failed') return 'No connection. Check it, then try again.';
  return e?.message ?? 'Sign-in did not work. Try again.';
}
const screen = gate(root, page.title, explain);

const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });
const signIn = () => screen('Sign in to open this app.', { text: 'Sign in with Google', onClick: () => signInWithPopup(auth, provider) });

async function open(user: User): Promise<void> {
  screen('Opening…');
  const db = firestoreDb(getFirestore(firebase, page.database), page.app, user.email ?? '');
  let config: WebConfig;
  try {
    config = await db.config();
  } catch (e) {
    const refused = (e as { code?: string }).code === 'permission-denied';
    screen(refused ? `${user.email} is not on the list of people who can open this app.` : explain(e as Error), {
      text: refused ? 'Use another account' : 'Try again',
      onClick: () => (refused ? signOut(auth) : open(user)),
    });
    return;
  }
  await runApp(root, page, config, db);
}

onAuthStateChanged(auth, (user) => {
  if ((user?.uid ?? '') === running) return;
  // Someone else, or no one: nothing of the last person's stays on the page.
  if (running) return location.reload();
  running = user?.uid ?? '';
  if (user) open(user).catch((e) => screen(explain(e)));
  else signIn();
});
