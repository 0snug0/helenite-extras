import { describe, expect, it } from 'vitest';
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
});
