// Runs a provider's own command-line tool: arguments go straight to the program, never through a shell.
import { execFile, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** What went wrong, in words the user can act on. `kind` says what the view offers. */
export class ToolError extends Error {
  constructor(message: string, readonly kind: 'missing' | 'signed-out' | 'failed' = 'failed') {
    super(message);
  }
}

/** A folder of its own for one run: tools read their settings from, and write logs to, where they run. */
export const workFolder = (): string => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'helenite-deploy-')));

/** Helenite starts with the desktop's PATH, which lacks the folders command-line tools are installed in. */
export function withBinPaths(path: string | undefined, home = process.env.HOME ?? ''): string {
  const have = (path ?? '').split(':').filter(Boolean);
  const extra = ['/opt/homebrew/bin', '/usr/local/bin', ...(home ? [`${home}/.local/bin`, `${home}/.npm-global/bin`, `${home}/.volta/bin`] : []), '/usr/bin', '/bin'];
  return [...have, ...extra.filter((p) => !have.includes(p))].join(':');
}

export interface RunOptions {
  cwd: string;
  /** Variables taken away from the tool, so it cannot pick up another sign-in than the one shown. */
  without?: readonly string[];
  /** Variables set for it. */
  with?: Record<string, string>;
  timeoutMs?: number;
}

export function toolEnv(without: readonly string[] = [], more: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, PATH: withBinPaths(process.env.PATH), NO_COLOR: '1' };
  for (const name of without) delete env[name];
  return { ...env, ...more };
}

export interface Ran {
  stdout: string;
  stderr: string;
}

export function run(tool: string, args: string[], o: RunOptions): Promise<Ran> {
  return new Promise((resolve, reject) => {
    execFile(tool, args, { cwd: o.cwd, env: toolEnv(o.without, o.with), maxBuffer: 64 * 1024 * 1024, timeout: o.timeoutMs ?? 120_000 }, (err, stdout, stderr) => {
      if (!err) return resolve({ stdout, stderr });
      const e = err as NodeJS.ErrnoException & { killed?: boolean };
      if (e.code === 'ENOENT') return reject(new ToolError(`"${tool}" is not installed.`, 'missing'));
      if (/env: node: No such file/.test(stderr)) return reject(new ToolError(`"${tool}" needs Node, which was not found.`, 'missing'));
      if (e.killed) return reject(new ToolError(`"${tool}" took too long and was stopped.`));
      reject(Object.assign(new ToolError(stderr.trim() || e.message), { stdout }));
    }).stdin?.end();
  });
}

/** Starts a tool that is spoken to over its input and output. */
export function start(tool: string, args: string[], o: RunOptions): ChildProcessWithoutNullStreams {
  return spawn(tool, args, { cwd: o.cwd, env: toolEnv(o.without, o.with), stdio: 'pipe' });
}
