import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCommand } from '../src/command';

describe('runCommand', () => {
  it('sends the prompt on stdin and returns stdout', async () => {
    expect(await runCommand('cat', 'hello\nworld')).toBe('hello\nworld');
  });

  it('rejects when the command fails, with its error output', async () => {
    await expect(runCommand('echo broken >&2; exit 3', '')).rejects.toThrow(/code 3: broken/);
    await expect(runCommand('no-such-command-meeting-merge', '')).rejects.toThrow(/exited with code/);
  });

  it('rejects when the command runs too long', async () => {
    await expect(runCommand('sleep 5', '', { timeoutMs: 200 })).rejects.toThrow(/timed out/);
  });

  it.skipIf(process.platform === 'win32')('on a timeout, stops what the command started as well', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'meeting-merge-')), 'pid');
    await expect(runCommand(`sleep 30 & echo $! > '${file}'; wait`, '', { timeoutMs: 500 })).rejects.toThrow(/timed out/);
    const pid = Number(readFileSync(file, 'utf8'));
    await new Promise((r) => setTimeout(r, 300));
    expect(() => process.kill(pid, 0)).toThrow();
  });
});
