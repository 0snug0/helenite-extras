// Which files two copies of a project both change, read from real git repositories in a temporary folder.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCommand, type Run } from '../../worktrees/src/run';
import type { Ticket, Tickets } from '../../worktrees/src/sort';
import { cleanUp, commit, ENV, git, put, temp } from '../../worktrees/test/repo';
import { readChanges } from '../src/changes';
import { listCopies, type Copy } from '../src/copies';
import { inOrder, othersOf, readShared, summary, tooltip, type Shared } from '../src/shared';

afterEach(cleanUp);
const run: Run = (cmd, args, cwd, o) => runCommand(cmd, args, cwd, o, ENV);
const TEXT = Array.from({ length: 20 }, (_, i) => `line ${i + 1}\n`).join('');
const t = (id: string, title = id, status = 'doing'): [string, Ticket[]] => [id.toLowerCase(), [{ id, title, status }]];
const OPEN: Tickets = new Map([t('Q-1', 'Maps'), t('Q-2', 'Lists'), t('Q-3', 'Trips')]);

function project() {
  const root = join(temp(), 'app');
  mkdirSync(root);
  git(root, 'init', '-q', '-b', 'main');
  put(root, '.gitignore', '.claude/\n');
  for (const f of ['a.ts', 'b.ts', 'c.ts']) put(root, f, TEXT);
  commit(root, 'README.md', 'hello\n');
  const add = (name: string, from = 'main') => {
    const dir = join(root, '.claude/worktrees', name);
    git(root, 'worktree', 'add', '-q', '-b', name, dir, from);
    return dir;
  };
  return { root, add };
}
async function check(root: string, path: string, tickets: Tickets | null = OPEN, using: Run = run) {
  const listed = await listCopies(run, root);
  if (!('list' in listed)) throw new Error(JSON.stringify(listed));
  const copies = listed.list;
  const copy = copies.find((c) => c.path === path)!;
  const changes = await readChanges(run, copy, copies);
  const shared = await readShared(using, copy, changes, othersOf(copy, copies, tickets), copies);
  const name = (p: string) => copies.find((c) => c.path === p)!.name;
  const marks = Object.fromEntries(Object.entries(shared.files).map(([k, places]) => [k, places.map((p) => `${name(p.copy)}:${p.key}`).sort()]));
  return { marks, unread: shared.unread.map(name), line: summary(shared, copies, tickets) };
}

describe('the copies compared with', () => {
  const copy = (name: string, project = false): Copy => ({ path: `/${name}`, name, project });
  const list = [copy('q-1-a'), copy('q-1-b'), copy('q-2-c'), copy('q-3-d'), copy('q-9-e'), copy('chat'), copy('app', true)];
  const tickets = new Map([t('Q-1'), t('Q-2'), t('Q-3', 'Trips', 'done')]);
  const of = (name: string, with_: Tickets | null = tickets) => othersOf(list.find((c) => c.name === name)!, list, with_).map((c) => c.name);

  it('are those of other open tickets, and the project', () => {
    expect(of('q-1-a')).toEqual(['q-2-c', 'app']);
    expect(of('chat')).toEqual(['q-1-a', 'q-1-b', 'q-2-c', 'app']);
    expect(of('app')).toEqual(['q-1-a', 'q-1-b', 'q-2-c']);
  });
  it('are only the project without the work queue', () => {
    expect(of('q-1-a', null)).toEqual(['app']);
    expect(of('app', null)).toEqual([]);
  });
});

describe('a file is shared', () => {
  it('by two tickets from different commits of main, and not when only main changed it', async () => {
    const { root, add } = project();
    const one = add('q-1-a');
    commit(root, 'b.ts', `${TEXT}main\n`);
    const two = add('q-2-b');
    commit(one, 'a.ts', `${TEXT}one\n`);
    commit(one, 'c.ts', `${TEXT}one\n`);
    put(two, 'a.ts', `two\n${TEXT}`);
    // Only the second has main's b.ts, and the first changes it: the second did not.
    put(one, 'b.ts', `one\n${TEXT}`);
    expect(await check(root, one)).toEqual({ marks: { 'a.ts': ['q-2-b:a.ts'] }, unread: [], line: '1 file is also changed in Q-2' });
    expect((await check(root, two)).marks).toEqual({ 'a.ts': ['q-1-a:a.ts'] });
  });

  it('after one of them merged a newer main', async () => {
    const { root, add } = project();
    const one = add('q-1-a');
    const two = add('q-2-b');
    commit(root, 'b.ts', `${TEXT}main\n`);
    git(one, 'merge', '-q', 'main');
    commit(one, 'a.ts', 'one\n');
    commit(two, 'a.ts', 'two\n');
    commit(two, 'b.ts', 'two\n');
    expect((await check(root, one)).marks).toEqual({ 'a.ts': ['q-2-b:a.ts'] });
  });

  it('by two tasks of an initiative, but not the file a third one landed on its branch', async () => {
    const { root, add } = project();
    git(root, 'branch', 'goal');
    const three = add('q-9-landed', 'goal');
    commit(three, 'landed.ts', 'three\n');
    git(root, 'branch', '-f', 'goal', 'q-9-landed');
    const one = add('q-1-a', 'goal');
    const two = add('q-2-b', 'goal');
    commit(one, 'a.ts', 'one\n');
    commit(two, 'a.ts', 'two\n');
    const got = await check(root, one);
    expect((await readChanges(run, { path: one, name: 'q-1-a', project: false }, [])).files.map((f) => f.path)).toEqual(['a.ts', 'landed.ts']);
    expect(got.marks).toEqual({ 'a.ts': ['q-2-b:a.ts'] });
    // Changed by both after it landed, it does count.
    put(one, 'landed.ts', 'three\none\n');
    put(two, 'landed.ts', 'two\nthree\n');
    expect((await check(root, one)).marks).toEqual({ 'a.ts': ['q-2-b:a.ts'], 'landed.ts': ['q-2-b:landed.ts'] });
  });

  it('when one renamed it, by either name', async () => {
    const { root, add } = project();
    const one = add('q-1-a');
    const two = add('q-2-b');
    const three = add('q-3-c');
    git(one, 'mv', 'a.ts', 'moved.ts');
    git(one, 'commit', '-qm', 'move');
    commit(two, 'a.ts', `${TEXT}two\n`);
    git(three, 'mv', 'a.ts', 'other.ts');
    expect((await check(root, one)).marks).toEqual({ 'moved.ts': ['q-2-b:a.ts', 'q-3-c:other.ts'] });
    expect((await check(root, two)).marks).toEqual({ 'a.ts': ['q-1-a:moved.ts', 'q-3-c:other.ts'] });
  });

  it('when it is new and not in git yet, or deleted', async () => {
    const { root, add } = project();
    const one = add('q-1-a');
    const two = add('q-2-b');
    put(one, 'fresh.ts', 'one\n');
    put(two, 'fresh.ts', 'two\n');
    put(two, 'alone.ts', 'two\n');
    git(one, 'rm', '-q', 'c.ts');
    put(two, 'c.ts', 'two\n');
    expect((await check(root, one)).marks).toEqual({ 'c.ts': ['q-2-b:c.ts'], 'fresh.ts': ['q-2-b:fresh.ts'] });
  });

  it('with what is not committed in the project, and not with what is', async () => {
    const { root, add } = project();
    const one = add('q-1-a');
    commit(root, 'b.ts', 'main\n');
    put(root, 'a.ts', 'you\n');
    commit(one, 'a.ts', 'one\n');
    commit(one, 'b.ts', 'one\n');
    expect(await check(root, one, null)).toEqual({ marks: { 'a.ts': ['app:a.ts'] }, unread: [], line: '1 file is also changed in this project' });
    expect((await check(root, root)).marks).toEqual({ 'a.ts': ['q-1-a:a.ts'] });
  });
});

describe('a check that fails', () => {
  it('leaves out the copy and counts it', async () => {
    const { root, add } = project();
    const one = add('q-1-a');
    const two = add('q-2-b');
    const three = add('q-3-c');
    for (const dir of [one, two, three]) put(dir, 'a.ts', `${dir}\n`);
    writeFileSync(join(git(three, 'rev-parse', '--absolute-git-dir'), 'index'), 'broken');
    expect(await check(root, one)).toEqual({ marks: { 'a.ts': ['q-2-b:a.ts'] }, unread: ['q-3-c'], line: '1 file is also changed in Q-2. 1 copy could not be checked' });
    rmSync(join(two, 'a.ts'));
    const none = await check(root, one, OPEN, async () => ({ code: -1, stdout: '', stderr: 'no' }));
    expect([none.marks, none.line]).toEqual([{}, '3 copies could not be checked']);
  });

  it('stops reading when it is ended', async () => {
    const { root, add } = project();
    const one = add('q-1-a');
    put(one, 'a.ts', 'one\n');
    const copies = ((await listCopies(run, root)) as { list: Copy[] }).list;
    const copy = copies.find((c) => c.path === one)!;
    const changes = await readChanges(run, copy, copies);
    let ran = 0;
    const end = new AbortController();
    end.abort();
    await readShared(async (...a) => (ran++, run(...a)), copy, changes, copies.filter((c) => c !== copy), copies, end.signal);
    expect(ran).toBe(1);
  });
});

describe('the words', () => {
  const copies: Copy[] = [['q-2-b'], ['q-3-c'], ['app', true]].map(([name, project]) => ({ path: `/${name}`, name: name as string, project: !!project }));
  const at = (...names: string[]) => names.map((n) => ({ copy: `/${n}`, key: 'x' }));
  it('name every place once', () => {
    const shared: Shared = { files: { x: at('q-2-b', 'app'), y: at('q-2-b', 'q-3-c') }, unread: [] };
    expect(summary(shared, copies, OPEN)).toBe('2 files are also changed in Q-2, Q-3 and in this project');
    expect(summary({ files: {}, unread: [] }, copies, OPEN)).toBe('');
    expect(tooltip(at('q-2-b'), copies, OPEN)).toBe('Also changed in Q-2: Lists');
    expect(tooltip(at('app'), copies, OPEN)).toBe('Also changed in this project, not committed');
    expect(tooltip(at('q-2-b', 'q-3-c'), copies, OPEN)).toBe('Also changed in Q-2 and Q-3');
  });
  it('are for the files that come first', () => {
    const file = (key: string) => ({ key, path: key, kind: 'changed' as const, added: 1, removed: 0 });
    expect(inOrder(['a', 'b', 'c'].map(file), { files: { c: at('app') }, unread: [] }).map((f) => f.key)).toEqual(['c', 'a', 'b']);
  });
});
