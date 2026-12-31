// Whether an app with its own Worker refuses someone who is not signed in: its private address is opened with no sign-in.
import type { Services } from '../services';
import type { Online } from './types';

/** Set on the Worker by this plugin. The names are part of what an app has to do (README.md). */
export const SIGN_IN = { id: 'SIGN_IN_GOOGLE_ID', secret: 'SIGN_IN_GOOGLE_SECRET', people: 'SIGN_IN_PEOPLE' } as const;
export const isSignInName = (name: string): boolean => (Object.values(SIGN_IN) as string[]).includes(name);

/** An address of the app. A path never leads to another site: worker-config.ts refuses one that would. */
export const at = (o: Pick<Online, 'url'>, path: string): string => new URL(path, o.url).href;

/** Null: it was refused. A `fresh` address takes a while to work, so it is asked for longer. */
export async function tryDoor(services: Pick<Services, 'ask' | 'sleep'>, url: string, fresh: boolean): Promise<Online['door'] | null> {
  let last: NonNullable<Online['door']> = { state: 'unknown', why: '' };
  let open = 0;
  for (let turn = 0; turn < (fresh ? 30 : 3); turn++) {
    if (turn) await services.sleep(fresh ? 10_000 : 5_000);
    try {
      const { status } = await services.ask(url);
      if (status === 401 || status === 403) return null;
      const isOpen = status >= 200 && status < 300;
      last = { state: isOpen ? 'open' : 'odd', why: `${url} answered ${status} without a sign-in, not 401 or 403.` };
      // The old code can answer for a moment after a change.
      if (isOpen && ++open === 3) break;
    } catch (e) {
      last = { state: 'unknown', why: (e as Error).message };
    }
  }
  return last;
}
