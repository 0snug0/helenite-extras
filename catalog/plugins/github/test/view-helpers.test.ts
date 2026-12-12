import { describe, expect, it } from 'vitest';
import { repoUrl, screenKey, titleOf } from '../src/view/helpers';

describe('view helpers', () => {
  it('keys a screen for its scroll position', () => {
    expect(screenKey({ screen: 'pulls' })).toBe('pulls');
    expect(screenKey({ screen: 'pull', number: 4 })).toBe('pull:4');
    expect(screenKey({ screen: 'commit', sha: 'abc' })).toBe('commit:abc');
  });
  it('titles the tab', () => {
    expect(titleOf({ screen: 'pulls' })).toBe('GitHub');
    expect(titleOf({ screen: 'pull', number: 4 })).toBe('PR #4');
    expect(titleOf({ screen: 'commit', sha: 'abcdef0123' })).toBe('Commit abcdef0');
  });
  it('reads the repository address from a pull request url', () => {
    const pr = { url: 'https://github.com/o/r/pull/3' };
    expect(repoUrl([pr] as never)).toBe('https://github.com/o/r');
    expect(repoUrl({ kind: 'pull', data: pr })).toBe('https://github.com/o/r');
    expect(repoUrl([])).toBe('');
  });
});
