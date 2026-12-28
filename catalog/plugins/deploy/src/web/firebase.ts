// The page of an app on Firebase: sign in with Google, then run the app over the data the rules let that person see.
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore/lite';
import { onlineApi } from './api';
import type { PageConfig, WebConfig } from './db';
import { firestoreDb } from './firestore';

const page: PageConfig = JSON.parse(document.getElementById('deploy-page')!.textContent!);
const root = document.getElementById('app')!;
const firebase = initializeApp(page.firebase);
const auth = getAuth(firebase);
let running: string | null = null;

/** The sign-in screen: the app's name, one line and one button. */
function screen(text: string, button?: { text: string; onClick: () => Promise<unknown> }): void {
  const box = document.createElement('main');
  box.className = 'deploy-gate';
  const title = document.createElement('h1');
  title.textContent = page.title;
  const line = document.createElement('p');
  line.textContent = text;
  line.setAttribute('role', 'status');
  box.append(title, line);
  if (button) {
    // hel-ignore control: the sign-in page runs outside Helenite, before any part is loaded
    const b = document.createElement('button');
    b.className = 'hel-button mod-cta';
    b.textContent = button.text;
    b.addEventListener('click', () => {
      b.disabled = true;
      button.onClick().catch((e) => {
        b.disabled = false;
        if (!/popup-closed|cancelled-popup/.test(String(e?.code))) line.textContent = explain(e);
      });
    });
    box.append(b);
  }
  root.replaceChildren(box);
}

function explain(e: { code?: string; message?: string }): string {
  if (e?.code === 'auth/unauthorized-domain') return 'Sign-in is not set up for this address yet. Tell the person who shared this app.';
  if (e?.code === 'auth/popup-blocked') return 'The browser blocked the sign-in window. Allow it, then try again.';
  if (e?.code === 'auth/network-request-failed') return 'No connection. Check it, then try again.';
  return e?.message ?? 'Sign-in did not work. Try again.';
}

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
  const icons = async (names: string[]) => Object.fromEntries(names.filter((n) => page.icons[n]).map((n) => [n, page.icons[n]]));
  const { default: mount } = await import(new URL(`/${page.entry}`, location.href).href);
  document.title = config.name;
  root.replaceChildren();
  mount(root, onlineApi({ win: window, app: page.app, config, db, icons }));
}

onAuthStateChanged(auth, (user) => {
  if ((user?.uid ?? '') === running) return;
  // Someone else, or no one: nothing of the last person's stays on the page.
  if (running) return location.reload();
  running = user?.uid ?? '';
  if (user) open(user).catch((e) => screen(explain(e)));
  else signIn();
});
