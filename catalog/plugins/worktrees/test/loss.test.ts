// What removing a worktree would lose, on real repositories: files, commits and repositories only it has.
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanUp, commit, git, NAME, put, setup } from './repo';

afterEach(cleanUp);

describe('look first: files that are not committed', () => {
  it.each([['an edited file', 'src/a.ts'], ['a new file', 'notes/todo.md'], ['build output git does not ignore', 'dist/main.js']])('%s', async (_what, file) => {
    const s = setup();
    put(s.path, file, 'changed\n');
    expect(await s.look()).toBe(`look: 1 uncommitted: 1 changed file is not committed: ${file}`);
  });

  it('a deleted file, a staged one, and a count of many', async () => {
    const s = setup();
    rmSync(join(s.path, 'src/a.ts'));
    expect(await s.look()).toContain('src/a.ts');
    git(s.path, 'add', '-A');
    expect(await s.look()).toContain('src/a.ts');
    for (const n of [1, 2, 3, 4]) put(s.path, `n${n}`);
    expect(await s.look()).toMatch(/^look: 5 uncommitted: 5 changed files .* and 2 more$/);
  });

  it('also when the repository is set not to show new files', async () => {
    const s = setup();
    git(s.main, 'config', 'status.showUntrackedFiles', 'no');
    put(s.path, 'new.ts');
    expect(await s.look()).toMatch(/^look: 1 uncommitted/);
  });

  it.each(['--assume-unchanged', '--skip-worktree'])('a file git was told not to watch: %s', async (flag) => {
    const s = setup();
    git(s.path, 'update-index', flag, 'src/a.ts');
    put(s.path, 'src/a.ts', 'mine\n');
    expect(await s.look()).toMatch(/^look: Hidden changes: .*src\/a\.ts/);
  });

  it('a merge that is not finished', async () => {
    const s = setup();
    git(s.path, 'checkout', '-qb', 'side');
    commit(s.path, 'src/side.ts');
    git(s.path, 'checkout', '-q', `worktree-${NAME}`);
    git(s.path, 'merge', '-q', '--no-ff', '--no-commit', '-s', 'ours', 'side');
    expect(await s.look()).toMatch(/^look: Unfinished merge/);
  });
});

describe('look first: commits on no branch', () => {
  it('its last commit, until a branch has it', async () => {
    const s = setup();
    git(s.path, 'checkout', '-q', '--detach');
    expect(await s.look()).toBe('go');
    const head = commit(s.path, 'src/b.ts');
    expect(await s.look()).toMatch(/^look: No branch/);
    git(s.main, 'branch', 'saved', head);
    expect(await s.look()).toBe('go');
  });

  it('one made in it and left behind', async () => {
    const s = setup();
    git(s.path, 'checkout', '-q', '--detach');
    const head = commit(s.path, 'src/b.ts');
    git(s.path, 'checkout', '-q', `worktree-${NAME}`);
    expect(await s.look()).toMatch(new RegExp(`^look: No branch: .*${head.slice(0, 9)}`));
    git(s.main, 'branch', 'saved', head);
    expect(await s.look()).toBe('go');
  });
});

describe('look first: a repository inside', () => {
  it.each(['inner', 'node_modules/inner'])('at %s, also in a folder git ignores', async (at) => {
    const s = setup();
    git(s.base, 'init', '-q', join(s.path, at));
    commit(join(s.path, at), 'x.ts');
    expect(await s.look()).toMatch(new RegExp(`^look: Repository inside: .*${at}`));
  });

  it('that is bare', async () => {
    const s = setup();
    git(s.base, 'init', '-q', '--bare', join(s.path, 'node_modules/b.git'));
    expect(await s.look()).toMatch(/^look: Repository inside/);
  });

  it('that is another worktree', async () => {
    const s = setup();
    git(s.main, 'worktree', 'add', '-q', '-b', 'inner', join(s.path, 'node_modules/inner'), 'origin/main');
    expect(await s.look()).toMatch(/^look: Repository inside/);
    expect(await s.look('inner')).toBe('go');
  });
});
