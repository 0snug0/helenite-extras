// @vitest-environment jsdom
// The page of an app on Supabase: it asks a stranger to sign in before anything of the app is loaded, and says so when
// sign-in is not set up.
import { expect, it, vi } from 'vitest';

it('asks to sign in, and does not leave for a sign-in that is off', async () => {
  document.body.innerHTML = `<script type="application/json" id="deploy-page">${JSON.stringify({ app: 'a', title: 'Trip planner', entry: 'view.js', icons: {}, supabase: { url: 'https://x.supabase.co', key: 'sb_publishable_x' } })}</script><div id="app"></div>`;
  const asked = vi.fn(async (_url: string) => Response.json({ external: { google: false } }));
  vi.stubGlobal('fetch', asked);
  await import('../src/web/supabase');
  const button = await vi.waitFor(() => document.querySelector<HTMLButtonElement>('.deploy-gate button') ?? Promise.reject(new Error('no button')), 5000);
  expect(document.querySelector('.deploy-gate')?.textContent).toBe('Trip plannerSign in to open this app.Sign in with Google');
  expect(asked).not.toHaveBeenCalled();
  button.click();
  await vi.waitFor(() => expect(document.querySelector('[role=status]')?.textContent).toBe('Sign-in is not set up yet. Tell the person who shared this app.'));
  expect(asked.mock.calls.map(([url]) => url)).toEqual(['https://x.supabase.co/auth/v1/settings']);
});
