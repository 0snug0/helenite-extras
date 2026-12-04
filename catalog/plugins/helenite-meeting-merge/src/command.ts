// Running the summary command: a shell command that reads the prompt on stdin and writes the summary to stdout.
// Node only (desktop); no obsidian import, so it is tested with real processes.
import type { ChildProcess } from 'node:child_process';

export const COMMAND_TIMEOUT_MS = 120_000;

/**
 * Runs `command` in the user's login shell (so a tool installed in their profile's PATH is found), writes `input` to
 * its stdin and resolves to its stdout. Rejects when it cannot start, exits with an error or runs past `timeoutMs` (then
 * it and every process it started are stopped).
 */
export function runCommand(command: string, input: string, o: { cwd?: string; timeoutMs?: number } = {}): Promise<string> {
  const cp = require('node:child_process') as typeof import('node:child_process');
  const win = process.platform === 'win32';
  const shell = win ? process.env.ComSpec || 'cmd.exe' : process.env.SHELL || '/bin/sh';
  const args = win ? ['/d', '/s', '/c', command] : ['-lc', command];
  return new Promise((resolve, reject) => {
    let child: ChildProcess;
    try {
      // Its own process group (not on Windows), so a timeout stops what the command started too, not just the shell.
      child = cp.spawn(shell, args, { cwd: o.cwd, env: process.env, stdio: ['pipe', 'pipe', 'pipe'], detached: !win });
    } catch (e) {
      reject(e);
      return;
    }
    let out = '';
    let err = '';
    let done = false;
    const finish = (e: Error | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (e) reject(e);
      else resolve(out);
    };
    const timer = setTimeout(() => {
      try {
        if (win || !child.pid) throw new Error('no process group');
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        child.kill('SIGTERM');
      }
      finish(new Error(`timed out after ${Math.round((o.timeoutMs ?? COMMAND_TIMEOUT_MS) / 1000)} s`));
    }, o.timeoutMs ?? COMMAND_TIMEOUT_MS);
    child.stdout?.on('data', (d) => (out += String(d)));
    child.stderr?.on('data', (d) => (err += String(d)));
    child.on('error', (e) => finish(e));
    child.on('close', (code) => finish(code === 0 ? null : new Error(`exited with code ${code}${err.trim() ? `: ${err.trim().slice(0, 300)}` : ''}`)));
    // A command that exits without reading its input closes the pipe; that is its exit code's business, not an error here.
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(input);
  });
}
