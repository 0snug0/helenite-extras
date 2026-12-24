// What a submodule keeps a worktree for, on real repositories: its own repository is deleted with the worktree.
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanUp, commit, git, put, setup } from './repo';

afterEach(cleanUp);

describe('look first: a submodule', () => {
  const sub = () => {
    const s = setup({ submodule: true });
    return { ...s, extras: join(s.path, 'extras') };
  };

  it('not when it is clean', async () => {
    expect(await sub().look()).toBe('go');
  });

  it.each(['src/e.ts', 'src/new.ts'])('with a change: %s', async (file) => {
    const s = sub();
    put(s.extras, file, 'changed\n');
    expect(await s.look()).toContain(`1 uncommitted: 1 changed file is not committed: extras/${file}`);
  });

  it('with commits no remote has', async () => {
    const s = sub();
    git(s.extras, 'checkout', '-qb', 'feat/e');
    commit(s.extras, 'src/f.ts');
    expect(await s.look()).toMatch(/^look: Not pushed/);
    // Left on its branch with the recorded commit checked out again: still only here.
    git(s.path, 'submodule', 'update', '-q');
    expect(await s.look()).toMatch(/^look: Not pushed/);
    git(s.extras, 'push', '-q', 'origin', 'feat/e');
    expect(await s.look()).toBe('go');
  });

  it('with a commit made on no branch and left behind', async () => {
    const s = sub();
    commit(s.extras, 'src/f.ts');
    git(s.path, 'submodule', 'update', '-q');
    expect(await s.look()).toMatch(/^look: Not pushed/);
  });

  it('with a stash', async () => {
    const s = sub();
    put(s.extras, 'src/e.ts', 'later\n');
    git(s.extras, 'stash', '-q');
    expect(await s.look()).toMatch(/^look: Submodule stash/);
  });

  it('with a worktree of its own', async () => {
    const s = sub();
    git(s.extras, 'worktree', 'add', '-q', '--detach', join(s.base, 'elsewhere'));
    expect(await s.look()).toMatch(/^look: Submodule worktree/);
  });

  it('moved and not committed, but not one merely left behind', async () => {
    const s = sub();
    const pushed = commit(join(s.main, 'extras'), 'src/f.ts');
    git(join(s.main, 'extras'), 'push', '-q', 'origin', 'HEAD:main');
    git(s.extras, 'fetch', '-q');
    git(s.extras, 'checkout', '-q', pushed);
    expect(await s.look()).toMatch(/^look: Submodule changed/);
    git(s.path, 'add', 'extras');
    expect(await s.look()).toMatch(/^look: 1 uncommitted/);
    git(s.path, 'commit', '-qm', 'bump');
    git(s.extras, 'checkout', '-q', `${pushed}~1`);
    expect(await s.look()).toBe('go');
  });

  it('not checked out, with its repository or stray files left', async () => {
    const s = sub();
    git(s.path, 'submodule', 'deinit', '-q', '--force', 'extras');
    expect(await s.look()).toMatch(/^look: Submodule kept/);
    rmSync(join(git(s.path, 'rev-parse', '--absolute-git-dir'), 'modules'), { recursive: true, force: true });
    put(s.path, 'extras/stray.ts');
    expect(await s.look()).toMatch(/^look: Submodule changed/);
    rmSync(join(s.path, 'extras/stray.ts'));
    expect(await s.look()).toBe('go');
  });

  it('that the checked-out commit no longer has, with its repository left', async () => {
    const s = sub();
    git(s.path, 'rm', '-q', 'extras');
    git(s.path, 'commit', '-qm', 'no extras');
    expect(await s.look()).toMatch(/^look: Submodule kept: .*extras/);
  });
});
