// The Google client's secret, in the Mac's keychain. It goes in on `security`'s input and never on a command line, where
// any program could read it. On another system it is kept only until Helenite closes.
import os from 'node:os';
import { run } from './run';

const SERVICE = 'Helenite Deploy: Google client';
/** What Google makes them of. Anything else could mean something to `security`, which reads its input as commands. */
const SECRET = /^[\w-]{10,200}$/;
export const CLIENT_ID = /^[\w-]{1,120}\.apps\.googleusercontent\.com$/;

export interface Keychain {
  /** It stays after Helenite is closed. */
  readonly lasting: boolean;
  /** Null when it is not there, or cannot be read. */
  get(client: string): Promise<string | null>;
  set(client: string, secret: string): Promise<void>;
}

export function keychain(platform: string = process.platform): Keychain {
  const lasting = platform === 'darwin';
  const memory = new Map<string, string>();
  const get = async (client: string): Promise<string | null> => {
    if (!lasting) return memory.get(client) ?? null;
    if (!CLIENT_ID.test(client)) return null;
    try {
      return (await run('security', ['find-generic-password', '-a', client, '-s', SERVICE, '-w'], { cwd: os.tmpdir() })).stdout.trim() || null;
    } catch {
      return null;
    }
  };
  return {
    lasting,
    get,
    async set(client, secret) {
      if (!CLIENT_ID.test(client)) throw new Error('A client ID ends in .apps.googleusercontent.com.');
      if (!SECRET.test(secret)) throw new Error('That is not a client secret of Google’s. It has only letters, digits, - and _.');
      if (!lasting) return void memory.set(client, secret);
      await run('security', ['-i'], { cwd: os.tmpdir(), input: `add-generic-password -U -a "${client}" -s "${SERVICE}" -w "${secret}"\n` }).catch(() => {});
      // It ends well also when it was refused, so only reading it back tells.
      if ((await get(client)) !== secret) throw new Error('Your keychain did not take the client secret. Unlock it and try again.');
    },
  };
}
