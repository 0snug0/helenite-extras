import { describe, expect, it, vi } from 'vitest';
import { openGithub, parseState } from '../src/nav';
import { GithubStore, type Source } from '../src/store';
import { DEFAULT_SETTINGS, globalToSave, mergeSettings, parseOverride, withDefaults } from '../src/settings';

describe('parseState', () => {
  it('keeps valid screens', () => {
    expect(parseState({ screen: 'commits' })).toEqual({ screen: 'commits' });
    expect(parseState({ screen: 'pull', number: 5, junk: 1 })).toEqual({ screen: 'pull', number: 5 });
    expect(parseState({ screen: 'commit', sha: ' abc ' })).toEqual({ screen: 'commit', sha: 'abc' });
  });
  it('falls back to the pull request list', () => {
    for (const bad of [null, 'x', {}, { screen: 'pull' }, { screen: 'pull', number: -1 }, { screen: 'commit', sha: '' }, { screen: 'nope' }]) {
      expect(parseState(bad)).toEqual({ screen: 'pulls' });
    }
  });
});

describe('openGithub', () => {
  function fakeApp(leaves: { root: unknown }[]) {
    const left = {}, right = {}, main = {};
    const mk = (root: unknown) => ({ getRoot: () => root, setViewState: vi.fn(async () => {}) });
    const made = leaves.map((l) => mk(l.root === 'left' ? left : l.root === 'right' ? right : main));
    const fresh = mk(main);
    const app = {
      workspace: { leftSplit: left, rightSplit: right, getLeavesOfType: () => made, getLeaf: vi.fn(() => fresh), revealLeaf: vi.fn() },
    };
    return { app, made, fresh };
  }
  it('reuses a leaf outside the side panels', async () => {
    const { app, made, fresh } = fakeApp([{ root: 'right' }, { root: 'main' }]);
    const leaf = await openGithub(app as never, { screen: 'pull', number: 3 });
    expect(leaf).toBe(made[1]);
    expect(made[1].setViewState).toHaveBeenCalledWith({ type: 'github', state: { screen: 'pull', number: 3 }, active: true });
    expect(fresh.setViewState).not.toHaveBeenCalled();
    expect(app.workspace.revealLeaf).toHaveBeenCalledWith(made[1]);
  });
  it('makes a tab when the only github leaf is in a side panel', async () => {
    const { app, made, fresh } = fakeApp([{ root: 'left' }, { root: 'right' }]);
    const leaf = await openGithub(app as never, { screen: 'commits' });
    expect(leaf).toBe(fresh);
    expect(made[0].setViewState).not.toHaveBeenCalled();
  });
});

describe('GithubStore', () => {
  const ctx = { app: {} as never, cwd: '/repo', account: '', repo: '' };
  function source(overrides: Partial<Source> = {}): Source {
    return {
      listPulls: vi.fn(async () => []), getPull: vi.fn(), currentPull: vi.fn(async () => null),
      listCommits: vi.fn(async () => []), getCommit: vi.fn(), currentBranch: vi.fn(async () => 'main'), ...overrides,
    } as Source;
  }
  it('shares one in-flight call and caches the result', async () => {
    const src = source();
    const s = new GithubStore(src);
    const [a, b] = await Promise.all([s.getPulls(ctx, 'open', 30), s.getPulls(ctx, 'open', 30)]);
    expect(a).toBe(b);
    await s.getPulls(ctx, 'open', 30);
    expect(src.listPulls).toHaveBeenCalledTimes(1);
    await s.getPulls(ctx, 'closed', 30);
    expect(src.listPulls).toHaveBeenCalledTimes(2);
  });
  it('refetches when stale, forced or invalidated, and keys by folder', async () => {
    let t = 0;
    const src = source();
    const s = new GithubStore(src, () => t);
    await s.getCommits(ctx, 10);
    t = 31_000;
    await s.getCommits(ctx, 10);
    await s.getCommits(ctx, 10, { force: true });
    expect(src.listCommits).toHaveBeenCalledTimes(3);
    await s.getCommits({ ...ctx, cwd: '/other' }, 10);
    expect(src.listCommits).toHaveBeenCalledTimes(4);
    s.invalidate(ctx);
    await s.getCommits(ctx, 10);
    expect(src.listCommits).toHaveBeenCalledTimes(5);
    await s.getCommits({ ...ctx, cwd: '/other' }, 10);
    expect(src.listCommits).toHaveBeenCalledTimes(5);
  });
  it('notifies subscribers, stops after unsubscribe, and does not cache a failure', async () => {
    const fail = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue('main');
    const s = new GithubStore(source({ currentBranch: fail }));
    const seen = vi.fn();
    const off = s.subscribe(seen);
    await expect(s.currentBranch(ctx)).rejects.toThrow('boom');
    expect(seen).not.toHaveBeenCalled();
    await expect(s.currentBranch(ctx)).resolves.toBe('main');
    expect(seen).toHaveBeenCalledTimes(1);
    off();
    s.invalidate();
    expect(seen).toHaveBeenCalledTimes(1);
  });
});

describe('vault settings', () => {
  it('lets the vault file win and ignores bad values', () => {
    const s = mergeSettings({ repoPath: '/g', prLimit: 10, showStatusBar: false }, { repoPath: '/v', prState: 'merged', prLimit: 500, commitLimit: 'x', accountLabel: 'evil' });
    expect(s).toMatchObject({ repoPath: '/v', prState: 'merged', prLimit: 100, commitLimit: 30, accountLabel: '', showStatusBar: false });
  });
  it('uses the global settings without a vault file', () => {
    expect(mergeSettings(null, null)).toEqual(DEFAULT_SETTINGS);
    expect(parseOverride('junk')).toEqual({});
  });
  it('keeps overridden values out of data.json', () => {
    const global = withDefaults({ repoPath: '/g', prLimit: 10 });
    const edited = { ...mergeSettings({ repoPath: '/g', prLimit: 10 }, { repoPath: '/v' }), accountLabel: 'gh2', repoPath: '/v' };
    expect(globalToSave(edited, global, { repoPath: '/v' })).toMatchObject({ repoPath: '/g', accountLabel: 'gh2', prLimit: 10 });
  });
});

import { isOverridden, withOverride } from '../src/settings';
import { describe as d2, expect as e2, it as i2 } from 'vitest';
d2('override helpers', () => {
  i2('sets, keeps other keys and removes', () => {
    const a = withOverride({ prLimit: 5 }, 'repoPath', '/x');
    e2(a).toEqual({ prLimit: 5, repoPath: '/x' });
    e2(isOverridden(a, 'repoPath')).toBe(true);
    e2(withOverride(a, 'repoPath', undefined)).toEqual({ prLimit: 5 });
    e2(isOverridden(null, 'prLimit')).toBe(false);
  });
});
