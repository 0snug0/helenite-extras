// Removing: what goes, what stays, and that each worktree is checked again after the dialog. Real repositories, all in a
// temporary folder.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanUp, commit, DEAD, git, NAME, put, SESSION, setup, ticket } from './repo';

afterEach(cleanUp);
const branches = (main: string) => git(main, 'branch', '--format=%(refname:short)').split('\n');
type S = ReturnType<typeof setup>;
const removals = (s: S) => s.state.ran.filter((a) => a[1] === 'worktree' && a[2] === 'remove');
/** What the dialog was opened for. */
const shown = async (s: S) => {
  await s.model.check();
  return s.model.rows().filter((r) => r.group === 'go');
};

describe('removing', () => {
  it('deletes the folder and keeps the branch, without forcing', async () => {
    const s = setup();
    const head = commit(s.path, 'src/b.ts');
    put(s.path, 'node_modules/dep/index.js');
    await s.model.remove(await shown(s));
    expect(existsSync(s.path)).toBe(false);
    expect(git(s.main, 'worktree', 'list')).not.toContain(NAME);
    expect(git(s.main, 'rev-parse', `worktree-${NAME}`)).toBe(head);
    expect([s.model.kept, s.model.rows(), s.model.removing]).toEqual([[], [], null]);
    expect(removals(s)).toEqual([['git', 'worktree', 'remove', s.path]]);
  });

  it('forces once for a submodule, never twice', async () => {
    const s = setup({ submodule: true });
    await s.model.remove(await shown(s));
    expect(existsSync(s.path)).toBe(false);
    expect(removals(s).map((a) => a.filter((x) => x === '--force' || x === '-f').length)).toEqual([0, 1]);
    expect(branches(s.main)).toContain(`worktree-${NAME}`);
  });

  it('takes every one it is given, and no other', async () => {
    const s = setup();
    const chat = s.add('chat');
    const dirty = s.add('dirty');
    put(dirty, 'new.ts');
    const go = await shown(s);
    expect(go.map((r) => r.facts.name).sort()).toEqual(['chat', NAME]);
    // Not even when asked: only "Can go" is ever removed.
    await s.model.remove(s.model.rows());
    expect([s.path, chat, dirty].map((p) => existsSync(p))).toEqual([false, false, true]);
    expect(s.model.rows().map((r) => r.facts.name)).toEqual(['dirty']);
  });

  it('removes past a lock left by a session that is gone', async () => {
    const s = setup();
    git(s.main, 'worktree', 'lock', '--reason', `claude session ${NAME} (pid ${DEAD})`, s.path);
    await s.model.remove(await shown(s));
    expect(existsSync(s.path)).toBe(false);
  });

  it('counts one that something else removed meanwhile as gone', async () => {
    const s = setup();
    const go = await shown(s);
    git(s.main, 'worktree', 'remove', s.path);
    await s.model.remove(go);
    expect([s.model.kept, s.model.rows()]).toEqual([[], []]);
  });
});

describe('one that changed while the dialog was open stays', () => {
  const change: [string, (s: S) => void, RegExp][] = [
    ['a file was added', (s) => put(s.path, 'new.ts', 'mine\n'), /1 changed file is not committed: new\.ts/],
    ['a commit was made', (s) => void commit(s.path, 'src/b.ts'), /changed since/],
    ['another branch was checked out', (s) => void git(s.path, 'checkout', '-qb', 'other'), /changed since/],
    ['a session locked it', (s) => void git(s.main, 'worktree', 'lock', '--reason', `claude session x (pid ${process.pid})`, s.path), /locked/],
    ['a program started in it', (s) => void (s.state.running = [s.path]), /running from it/],
    ['a session of its ticket opened', (s) => void (s.state.live = [SESSION]), /session of its ticket is open/],
    ['its ticket was reopened', (s) => void (s.state.tickets = [ticket({ status: 'ready' })]), /not finished/],
    ['a project was opened from it', (s) => void (s.state.roots = [s.path]), /project is opened/],
    ['the queue was turned off', (s) => void (s.state.tickets = null), /cannot be looked up/],
  ];
  it.each(change)('%s', async (_what, then, why) => {
    const s = setup();
    const go = await shown(s);
    expect(go).toHaveLength(1);
    then(s);
    await s.model.remove(go);
    expect(existsSync(s.path)).toBe(true);
    expect(removals(s)).toEqual([]);
    expect(s.model.kept).toEqual([{ title: 'Work', why: expect.stringMatching(why) }]);
    expect(s.row()?.group).not.toBe('go');
    expect(s.row()?.reason?.detail).toMatch(why);
  });

  it('and the file is untouched, its row says why, and the others go', async () => {
    const s = setup();
    const chat = s.add('chat');
    const go = await shown(s);
    put(s.path, 'new.ts', 'mine\n');
    await s.model.remove(go);
    expect(readFileSync(join(s.path, 'new.ts'), 'utf8')).toBe('mine\n');
    expect(existsSync(chat)).toBe(false);
    expect(s.row()).toMatchObject({ group: 'look', reason: { text: '1 uncommitted' } });
  });

  it('also when it is locked, or gets a file, during the last look', async () => {
    for (const then of [(s: S) => git(s.main, 'worktree', 'lock', s.path), (s: S) => put(s.path, 'late.ts')]) {
      const s = setup();
      const go = await shown(s);
      s.deps.run = async (cmd, ...rest) => {
        if (cmd === 'lsof') then(s);
        return s.run(cmd, ...rest);
      };
      await s.model.remove(go);
      expect(existsSync(s.path)).toBe(true);
      expect(s.model.kept).toHaveLength(1);
    }
  });

  it('and so does one git fails to remove, or when git stops answering', async () => {
    for (const broken of ['remove', 'list']) {
      const s = setup();
      const go = await shown(s);
      s.deps.run = async (cmd, args, ...rest) => (args[0] === 'worktree' && args[1] === broken ? { code: 128, stdout: '', stderr: 'broken' } : s.run(cmd, args, ...rest));
      await s.model.remove(go);
      expect(existsSync(s.path)).toBe(true);
      expect(s.row()).toMatchObject({ group: 'look', reason: { text: broken === 'remove' ? 'Not removed' : 'Check failed' } });
    }
  });

  it('and nothing more is removed once the plugin is turned off', async () => {
    const s = setup();
    const chat = s.add('chat');
    const go = await shown(s);
    s.deps.run = async (cmd, args, ...rest) => {
      if (args[1] === 'remove') s.model.end();
      return s.run(cmd, args, ...rest);
    };
    await s.model.remove(go);
    expect([s.path, chat].filter((p) => existsSync(p))).toHaveLength(1);
  });
});
