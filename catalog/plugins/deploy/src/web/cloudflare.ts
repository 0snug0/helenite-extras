// The page of an app on Cloudflare. Access asked for the sign-in before this page came, and the Worker checked it: what is
// left is to run the app.
import { workerDb } from './cloudflare-db';
import type { PageConfig } from './db';
import { gate, readPage, runApp } from './gate';

const { page, root } = readPage<PageConfig>();
const screen = gate(root, page.title, (e) => e?.message ?? 'The app did not open. Try again.');

async function open(): Promise<void> {
  screen('Opening…');
  const db = workerDb();
  try {
    await runApp(root, page, await db.config(), db);
  } catch (e) {
    screen((e as Error).message, { text: 'Try again', onClick: async () => location.reload() });
  }
}
void open();
