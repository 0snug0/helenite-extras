// @vitest-environment jsdom
// The sign-in page starts by itself and asks a stranger to sign in, before anything of the app is loaded.
import { expect, it, vi } from 'vitest';

it('asks to sign in', async () => {
  const firebase = { apiKey: 'none', authDomain: 'demo.firebaseapp.com', projectId: 'demo', appId: 'a' };
  document.body.innerHTML = `<script type="application/json" id="deploy-page">${JSON.stringify({ app: 'a', title: 'Trip planner', entry: 'view.js', icons: {}, database: 'd', firebase })}</script><div id="app"></div>`;
  const asked = vi.fn(async () => { throw new Error('no network'); });
  vi.stubGlobal('fetch', asked);
  await import('../src/web/firebase');
  await vi.waitFor(() => expect(document.querySelector('.deploy-gate button')?.textContent).toBe('Sign in with Google'), 5000);
  expect(document.querySelector('.deploy-gate')?.textContent).toBe('Trip plannerSign in to open this app.Sign in with Google');
  expect(asked).not.toHaveBeenCalled();
});
