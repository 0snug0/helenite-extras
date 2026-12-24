// Which group each worktree is put in, on real repositories: every reason to keep one has its case here. Most are the
// cases of plugins/core-work-queue/test/worktree-cleanup.test.ts in the helenite repository.
import { mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanUp, commit, DEAD, git, NAME, put, SESSION, setup, temp, ticket } from './repo';

afterEach(cleanUp);
const lock = (main: string, path: string, reason: string) => git(main, 'worktree', 'lock', '--reason', reason, path);

describe('the list', () => {
  it('has every worktree but the main one, also from inside one of them', async () => {
    const s = setup();
    s.add('chat');
    await s.model.check();
    expect(s.model.rows().map((r) => r.facts.name).sort()).toEqual(['chat', NAME]);
    s.state.root = s.path;
    await s.model.check();
    expect(s.model.rows()).toHaveLength(2);
  });

  it('is empty without worktrees, and says so of a folder in no repository', async () => {
    const s = setup({ none: true });
    await s.model.check();
    expect([s.model.state, s.model.rows()]).toEqual(['ready', []]);
    s.state.root = temp();
    await s.model.check();
    expect(s.model.state).toBe('no-git');
  });

  it('says when git cannot run', async () => {
    const s = setup();
    s.deps.run = async () => ({ code: -1, stdout: '', stderr: 'spawn git ENOENT' });
    await s.model.check();
    expect([s.model.state, s.model.error]).toEqual(['error', '"git" was not found. Install git.']);
  });

  it('leaves out one whose folder is gone, and keeps one git lost touch with', async () => {
    const s = setup();
    // Its folder is ignored, so the repository around it, which git would answer for, is clean.
    commit(s.main, '.gitignore', 'node_modules/\n.claude/\n');
    rmSync(join(s.path, '.git'));
    expect(await s.look()).toMatch(/^look: Check failed: .*\.git file/);
    rmSync(s.path, { recursive: true });
    expect(await s.look()).toBe('not listed');
  });

  it('measures one folder at a time, and stops when the view closes', async () => {
    const s = setup();
    for (const n of ['a', 'b', 'c']) s.add(n);
    let now = 0, most = 0;
    const ended: string[] = [];
    s.deps.run = async (cmd, args, cwd, o) => {
      if (cmd !== 'du') return s.run(cmd, args, cwd, o);
      most = Math.max(most, ++now);
      const r = await s.run(cmd, args, cwd, o);
      now--;
      ended.push(args[1]!);
      if (ended.length === 2) s.model.stop();
      return r;
    };
    await s.model.check();
    await expect.poll(() => ended.length).toBe(2);
    await new Promise((r) => setTimeout(r, 100));
    expect([ended.length, most]).toEqual([2, 1]);
    expect(s.model.sizes.size).toBeLessThan(3);
    s.deps.run = s.run;
    await s.model.check();
    await expect.poll(() => s.model.sizes.size).toBe(4);
    expect([...s.model.sizes.values()].every((n) => n > 0)).toBe(true);
  });
});

describe('can go', () => {
  it('has a clean worktree of a closed ticket, or of none, with commits only its branch has', async () => {
    const s = setup();
    commit(s.path, 'src/b.ts');
    s.add('chat');
    for (const status of ['done', 'dropped']) {
      s.state.tickets = [ticket({ status })];
      expect(await s.look()).toBe('go');
    }
    expect(await s.look('chat')).toBe('go');
  });

  it('does not mind files git ignores', async () => {
    const s = setup();
    put(s.path, 'node_modules/dep/index.js');
    expect(await s.look()).toBe('go');
  });
});

describe('in use', () => {
  it('while a running process holds the lock, and not once that is gone', async () => {
    const s = setup();
    lock(s.main, s.path, `claude session ${NAME} (pid ${process.pid} start Fri Nov 27 06:43:16 2026)`);
    expect(await s.look()).toMatch(/^use: Session is open/);
    git(s.main, 'worktree', 'unlock', s.path);
    lock(s.main, s.path, `claude session ${NAME} (pid ${DEAD} start Fri Nov 27 06:43:16 2026)`);
    expect(await s.look()).toBe('go');
  });

  it.each(['keep this one', `held by hand (pid ${DEAD})`])('while anything else locks it: %s', async (reason) => {
    const s = setup();
    lock(s.main, s.path, reason);
    expect(await s.look()).toBe(`use: Locked: Locked: ${reason}`);
  });

  it('while locked without a reason', async () => {
    const s = setup();
    git(s.main, 'worktree', 'lock', s.path);
    expect(await s.look()).toMatch(/^use: Locked/);
  });

  it('while a program runs from it or below it, but not next to it', async () => {
    const s = setup();
    for (const at of [s.path, join(s.path, 'out/App.app/Contents/MacOS/App')]) {
      s.state.running = [s.main, at];
      expect(await s.look()).toMatch(/^use: Program running/);
    }
    s.state.running = [s.main, `${s.path}-sibling`];
    expect(await s.look()).toBe('go');
  });

  it('while a project is opened from it, also by another path', async () => {
    const s = setup();
    const link = join(s.base, 'link');
    symlinkSync(s.main, link);
    s.state.roots = [s.main, join(link, '.claude/worktrees', NAME)];
    expect(await s.look()).toMatch(/^use: Project is open/);
    mkdirSync(join(s.path, 'docs'));
    s.state.roots = [join(s.path, 'docs')];
    expect(await s.look()).toMatch(/^use: Project is open/);
  });

  it('while a session of its ticket is open, also an earlier one', async () => {
    const s = setup();
    s.state.live = [SESSION];
    expect(await s.look()).toMatch(/^use: Session is open/);
    s.state.tickets = [ticket({ session: undefined, log: [`2026-11-20T10:00:00Z Started a session with W (session ${SESSION}) on branch x.`] })];
    expect(await s.look()).toMatch(/^use: Session is open/);
  });
});

describe('look first: a check that failed', () => {
  it('when programs, projects or sessions cannot be listed', async () => {
    const s = setup();
    s.state.running = null;
    expect(await s.look()).toMatch(/^look: Check failed: .*running programs/);
    s.state.running = [s.main];
    s.state.roots = null;
    expect(await s.look()).toMatch(/^look: Check failed: .*projects/);
    s.state.roots = [];
    s.state.live = null;
    expect(await s.look()).toMatch(/^look: Check failed: .*session/);
  });

  it('when the list of programs was cut off', async () => {
    const s = setup();
    s.deps.run = async (cmd, ...rest) => (cmd === 'lsof' ? { code: -1, stdout: `p1\nfcwd\nn${s.main}\n`, stderr: 'timed out' } : s.run(cmd, ...rest));
    expect(await s.look()).toMatch(/^look: Check failed/);
  });

  it.each([['git', 'status'], ['git', 'ls-files'], ['git', 'rev-list'], ['git', 'log'], ['git', 'rev-parse'], ['find', '']])('when %s %s fails', async (cmd, sub) => {
    const s = setup();
    s.deps.run = async (c, args, ...rest) => (c === cmd && (!sub || args[0] === sub) ? { code: 128, stdout: '', stderr: 'broken' } : s.run(c, args, ...rest));
    expect(await s.look()).toMatch(/^look: Check failed/);
  });
});

describe('look first: its ticket', () => {
  it.each(['backlog', 'ready', 'preparing', 'eng-ready', 'doing', 'testing', 'review', 'a-new-status'])('is open: %s', async (status) => {
    const s = setup();
    s.state.tickets = [ticket({ status })];
    expect(await s.look()).toMatch(/^look: Ticket is open/);
  });

  it('cannot be looked up, as the queue has none with that id or is off', async () => {
    const s = setup();
    s.state.tickets = [ticket({ id: 'Q-12' })];
    expect(await s.look()).toMatch(/^look: Ticket not found/);
    s.state.tickets = null;
    expect(await s.look()).toMatch(/^look: Ticket not found: .*off/);
  });

  it('is reopened: the row moves without a new check', async () => {
    const s = setup();
    expect(await s.look()).toBe('go');
    s.state.tickets = [ticket({ status: 'ready' })];
    expect(s.row()?.group).toBe('look');
  });
});
