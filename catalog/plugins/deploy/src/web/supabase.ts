// The page of an app with its data in Supabase: sign in with Google, then run the app over the data the rules let that
// person see.
import { GoTrueClient, type User } from '@supabase/auth-js';
import type { PageConfig, WebConfig } from './db';
import { gate, readPage, runApp } from './gate';
import { supabaseDb } from './supabase-db';

interface SupabasePage extends PageConfig {
  supabase: { url: string; key: string };
}

const { page, root } = readPage<SupabasePage>();
const { url, key } = page.supabase;
const WHERE = `helenite-where-${page.app}`;
const NOT_SET_UP = 'Sign-in is not set up yet. Tell the person who shared this app.';

/** Google sends people back to the front page, with what went wrong in the address. */
const back = new URLSearchParams(location.search);
const wrong = back.get('error_code') ?? back.get('error');
const auth = new GoTrueClient({ url: `${url}/auth/v1`, headers: { apikey: key }, storageKey: `helenite-${page.app}`, flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true });
let running: string | null = null;

function explain(e: { name?: string; message?: string }): string {
  if (e?.name === 'AuthRetryableFetchError' || e instanceof TypeError) return 'No connection. Check it, then try again.';
  return e?.message || 'Sign-in did not work. Try again.';
}
const screen = gate(root, page.title, explain);

async function google(): Promise<void> {
  const settings = await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })).json();
  if (!settings?.external?.google) throw new Error(NOT_SET_UP);
  // Where the person was going, for when they are back.
  sessionStorage.setItem(WHERE, location.pathname + location.search + location.hash);
  const { error } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/`, queryParams: { prompt: 'select_account' } } });
  if (error) throw error;
}
const signIn = (text = 'Sign in to open this app.') => screen(text, { text: 'Sign in with Google', onClick: google });

async function open(user: User): Promise<void> {
  screen('Opening…');
  const db = supabaseDb({ url, key, app: page.app, token: async () => (await auth.getSession()).data.session?.access_token ?? null });
  let config: WebConfig;
  try {
    config = await db.config();
  } catch (e) {
    const refused = (e as { code?: string }).code === 'denied';
    screen(refused ? `${user.email} is not on the list of people who can open this app.` : explain(e as Error), {
      text: refused ? 'Use another account' : 'Try again',
      onClick: async () => {
        if (!refused) return open(user);
        await auth.signOut({ scope: 'local' });
      },
    });
    return;
  }
  await runApp(root, page, config, db);
}

function change(user: User | null): void {
  if ((user?.id ?? '') === running) return;
  // Someone else, or no one: nothing of the last person's stays on the page.
  if (running) return location.reload();
  const first = running === null;
  running = user?.id ?? '';
  if (!user) {
    if (wrong) history.replaceState(null, '', '/');
    return signIn(!first || !wrong ? undefined : wrong === 'access_denied' ? undefined : wrong === 'signup_disabled' ? NOT_SET_UP : 'Sign-in did not work. Try again.');
  }
  const where = sessionStorage.getItem(WHERE);
  sessionStorage.removeItem(WHERE);
  if (where?.startsWith('/') && !where.startsWith('//')) history.replaceState(null, '', where);
  open(user).catch((e) => screen(explain(e)));
}

// The client holds a lock while it tells of a change, so nothing is asked of it until that is over.
auth.onAuthStateChange((_event, session) => void setTimeout(() => change(session?.user ?? null)));
