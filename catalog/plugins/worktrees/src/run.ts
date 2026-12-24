// Runs git, lsof, find and du without a shell. An app opened from the Finder does not inherit the login PATH, so the
// usual places these live are added after it.
import { execFile } from 'child_process';

export interface Ran {
  code: number;
  stdout: string;
  stderr: string;
}
export interface RunOptions {
  /** 0 for no limit. */
  timeout?: number;
  /** Ends the program early. */
  signal?: AbortSignal;
}
export type Run = (cmd: string, args: string[], cwd: string, o?: RunOptions) => Promise<Ran>;

const EXTRA_PATH = ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin', '/usr/sbin'];

/** The environment without what would point git at another repository than the folder it runs in. */
function gitEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const { GIT_DIR: _d, GIT_WORK_TREE: _w, GIT_INDEX_FILE: _i, GIT_COMMON_DIR: _c, GIT_OBJECT_DIRECTORY: _o, GIT_NAMESPACE: _n, GIT_PREFIX: _p, ...rest } = env;
  const PATH = [env.PATH, ...EXTRA_PATH].filter(Boolean).join(':');
  return { ...rest, PATH, LC_ALL: 'C', GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' };
}

/** Never rejects: a program that did not run, was cut off or was ended has the code -1. */
export function runCommand(cmd: string, args: string[], cwd: string, o: RunOptions = {}, env: NodeJS.ProcessEnv = process.env): Promise<Ran> {
  const all = cmd === 'git' ? ['-c', 'core.fsmonitor=false', '-c', 'core.untrackedCache=false', ...args] : args;
  return new Promise((resolve) => {
    try {
      execFile(cmd, all, { cwd, timeout: o.timeout ?? 60_000, signal: o.signal, maxBuffer: 256 * 1024 * 1024, env: gitEnv(env) }, (err, stdout, stderr) => {
        const code = !err ? 0 : typeof err.code === 'number' ? err.code : -1;
        resolve({ code, stdout: String(stdout ?? ''), stderr: String(stderr || err?.message || '') });
      });
    } catch (e) {
      resolve({ code: -1, stdout: '', stderr: e instanceof Error ? e.message : String(e) });
    }
  });
}
