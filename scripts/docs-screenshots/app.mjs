// Launches a throwaway Helenite: its own HOME, user data and demo vault, so no picture can show real data
// and the person's running app is not touched. Nothing needs the screen: pictures come over DevTools.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { listTargets, Page } from './cdp.mjs';

export const APP = process.env.HELENITE_APP ?? '/Applications/Helenite.app';

export function paths(work) {
  const home = join(work, 'home');
  return { work, home, data: join(work, 'user-data'), vault: join(home, 'Field Notes'), log: join(work, 'app.log'), bin: join(work, 'bin') };
}

/** `fresh` starts with no user data, which is what shows the setup wizard. */
export function launch(work, { port = 9333, vault = true, args = [], env = {} } = {}) {
  const p = paths(work);
  // A second app on the same port would be driven instead of this one.
  if (spawnSync('lsof', [`-iTCP:${port}`, '-sTCP:LISTEN']).status === 0) throw new Error(`port ${port} is in use; pass --port`);
  for (const d of [p.home, p.data, p.bin]) mkdirSync(d, { recursive: true });
  const out = openSync(p.log, 'w');
  const child = spawn(join(APP, 'Contents/MacOS/Helenite'),
    [`--user-data=${p.data}`, `--remote-debugging-port=${port}`, '--use-mock-keychain', ...(vault ? [`--vault=${p.vault}`] : []), ...args],
    {
      env: { HOME: p.home, USER: 'demo', PATH: `${p.bin}:/usr/bin:/bin:/usr/sbin:/sbin`, LANG: 'en_US.UTF-8', SHELL: '/bin/zsh', ...env },
      stdio: ['ignore', out, out],
    });
  return { child, port, ...p, async stop() {
    child.kill('SIGTERM');
    for (let i = 0; i < 50 && child.exitCode === null && child.signalCode === null; i++) await sleep(100);
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    // Its background daemons outlive it, as launchd jobs: unload the ones whose plists this run wrote, and no others.
    const jobs = join(p.data, 'daemon');
    for (const file of existsSync(jobs) ? readdirSync(jobs).filter((f) => f.endsWith('.plist')) : []) {
      spawnSync('launchctl', ['bootout', `gui/${process.getuid()}/${file.slice(0, -'.plist'.length)}`]);
    }
    spawnSync('pkill', ['-f', p.data]);
  } };
}

export const reset = (work) => rmSync(work, { recursive: true, force: true });

/** The vault window's page: the one whose URL names `vaultName`. */
export async function vaultPage(port, vaultName, ms = 30000) {
  const end = Date.now() + ms;
  for (;;) {
    const found = (await listTargets(port).catch(() => [])).find(
      (t) => t.type === 'page' && new URL(t.url || 'about:blank').searchParams.get('name') === vaultName);
    if (found) return Page.connect(found);
    if (Date.now() > end) throw new Error(`no window for vault ${vaultName}`);
    await sleep(300);
  }
}
