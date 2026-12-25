// The lists and the lines, read from real git repositories in a temporary folder.
import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runCommand, type Run } from '../../worktrees/src/run';
import type { Ticket } from '../../worktrees/src/sort';
import { cleanUp, commit, ENV, git, put, temp } from '../../worktrees/test/repo';
import { readChanges, readLines, type FileChange } from '../src/changes';
import { labels, listCopies, type Copy } from '../src/copies';

afterEach(cleanUp);
const ran: string[][] = [];
const run: Run = (cmd, args, cwd, o) => (ran.push(args), runCommand(cmd, args, cwd, o, ENV));

function project(branch = 'main') {
  const root = join(temp(), 'app');
  mkdirSync(root);
  git(root, 'init', '-q', '-b', branch);
  put(root, '.gitignore', 'ignored/\n.claude/\n');
  put(root, 'src/a.ts', Array.from({ length: 20 }, (_, i) => `line ${i + 1}\n`).join(''));
  put(root, 'gone.ts', 'one\ntwo\n');
  commit(root, 'README.md', 'hello\n');
  const add = (name: string) => {
    const dir = join(root, '.claude/worktrees', name);
    git(root, 'worktree', 'add', '-q', '-b', name, dir);
    return dir;
  };
  return { root, add };
}
const copies = async (root: string): Promise<Copy[]> => {
  const l = await listCopies(run, root);
  if (!('list' in l)) throw new Error(JSON.stringify(l));
  return l.list;
};
async function read(root: string, path = root) {
  const all = await copies(root);
  const copy = all.find((c) => c.path === path)!;
  const changes = await readChanges(run, copy, all);
  const lines = async (p: string, kind?: string) => {
    const got = await readLines(run, copy, changes.base, changes.files.find((f) => f.path === p && (!kind || f.kind === kind))!);
    return got && got.map((l) => (l.kind === 'gap' ? `~${l.count}` : `${{ same: ' ', added: '+', removed: '-' }[l.kind]}${l.text}`));
  };
  return { ...changes, lines };
}
const brief = (files: FileChange[]) => files.map((f) => `${f.kind} ${f.from ? `${f.from} > ` : ''}${f.path} ${f.closed ?? `+${f.added} -${f.removed}`}`);

describe('the copies', () => {
  it('are the worktrees, newest work first, and the project last', async () => {
    const { root, add } = project();
    const at = (dir: string, t: number) => utimesSync(join(git(dir, 'rev-parse', '--absolute-git-dir'), 'logs/HEAD'), t, t);
    at(add('q-1-old'), 1000);
    at(add('chat'), 3000);
    at(add('q-2-mid'), 2000);
    expect((await copies(root)).map((c) => [c.name, c.project])).toEqual([['chat', false], ['q-2-mid', false], ['q-1-old', false], ['app', true]]);
    rmSync(join(root, '.claude/worktrees/chat'), { recursive: true });
    expect(await copies(root)).toHaveLength(3);
  });

  it('leave out a bare repository, and say when there is no git', async () => {
    const { root } = project();
    const bare = join(root, '..', 'b.git');
    git(root, 'clone', '-q', '--bare', root, bare);
    git(bare, 'worktree', 'add', '-q', '-b', 'x', join(root, '..', 'x'));
    expect((await copies(bare)).map((c) => c.name)).toEqual(['x']);
    expect(await listCopies(run, temp())).toEqual({ noGit: true });
  });

  it('are named after their tickets, or their folders', () => {
    const copy = (name: string, isProject = false): Copy => ({ path: `/${name}`, name, project: isProject });
    const list = [copy('q-1-a'), copy('q-1-b'), copy('q-2-c'), copy('chat'), copy('app', true)];
    const t = (id: string, title: string, status = 'doing'): Ticket => ({ id, title, status });
    const tickets = new Map([['q-1', [t('Q-1', 'Other', 'done'), t('Q-1', 'Maps')]], ['q-2', [t('Q-2', 'Lists')]]]);
    expect([...labels(list, tickets).values()]).toEqual(['Q-1: Maps (q-1-a)', 'Q-1: Maps (q-1-b)', 'Q-2: Lists', 'chat', 'This project: not committed']);
    expect([...labels(list, null).values()].slice(0, 3)).toEqual(['q-1-a', 'q-1-b', 'q-2-c']);
  });
});

describe('the changed files', () => {
  it('of a worktree are all since it left the main branch, committed or not', async () => {
    const { root, add } = project();
    const dir = add('work');
    commit(root, 'later.ts');
    commit(dir, 'src/b.ts', 'b\n');
    commit(dir, 'src/b.ts', 'b\nb2\n');
    put(dir, 'src/a.ts', readFileSync(join(dir, 'src/a.ts'), 'utf8').replace('line 10\n', 'line ten\nmore\n'));
    git(dir, 'rm', '-q', 'gone.ts');
    put(dir, 'fresh.ts', 'x\ny');
    put(dir, 'ignored/z.ts');
    const r = await read(root, dir);
    expect(brief(r.files)).toEqual(['new fresh.ts +2 -0', 'deleted gone.ts +0 -2', 'changed src/a.ts +2 -1', 'new src/b.ts +2 -0']);
    expect([r.commits, r.added, r.removed]).toEqual([2, 6, 3]);
    expect(await r.lines('src/a.ts')).toEqual(['~6', ' line 7', ' line 8', ' line 9', '-line 10', '+line ten', '+more', ' line 11', ' line 12', ' line 13', '~7']);
    expect(await r.lines('gone.ts')).toEqual(['-one', '-two']);
    expect(await r.lines('fresh.ts')).toEqual(['+x', '+y']);
    expect(await r.lines('src/b.ts')).toEqual(['+b', '+b2']);
  });

  it('of the project are only those not committed', async () => {
    const { root, add } = project();
    add('work');
    commit(root, 'done.ts');
    expect((await read(root)).files).toEqual([]);
    put(root, 'README.md', 'hello\nyou\n');
    const r = await read(root);
    expect([brief(r.files), r.commits]).toEqual([['changed README.md +1 -0'], null]);
  });

  it('are compared with origin/main first, and with the last commit when there is no main branch', async () => {
    const { root, add } = project();
    git(root, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
    commit(root, 'local.ts');
    expect(brief((await read(root, add('work'))).files)).toEqual(['new local.ts +1 -0']);
    const other = project('trunk');
    const dir = other.add('work');
    commit(dir, 'b.ts');
    put(dir, 'c.ts');
    const r = await read(other.root, dir);
    expect([brief(r.files), r.commits]).toEqual([['new c.ts +1 -0'], null]);
  });

  it('are all new in a repository with no commit', async () => {
    const root = temp();
    git(root, 'init', '-q', '-b', 'main');
    put(root, 'staged.ts');
    git(root, 'add', '-A');
    put(root, 'loose.ts');
    const r = await read(root);
    expect(brief(r.files)).toEqual(['new loose.ts +1 -0', 'new staged.ts +1 -0']);
    expect(await r.lines('staged.ts')).toEqual(['+x']);
  });

  it('can be renamed, also into a folder with the old name', async () => {
    const { root, add } = project();
    const dir = add('work');
    renameSync(join(dir, 'src/a.ts'), join(dir, 'tmp'));
    put(dir, 'src/a.ts/extra.ts', 'e\n');
    renameSync(join(dir, 'tmp'), join(dir, 'src/a.ts/index.ts'));
    writeFileSync(join(dir, 'src/a.ts/index.ts'), 'last\n', { flag: 'a' });
    git(dir, 'mv', 'gone.ts', 'moved.ts');
    git(dir, 'add', '-A');
    const r = await read(root, dir);
    expect(brief(r.files)).toEqual(['renamed gone.ts > moved.ts +0 -0', 'new src/a.ts/extra.ts +1 -0', 'renamed src/a.ts > src/a.ts/index.ts +1 -0']);
    expect(await r.lines('moved.ts')).toEqual([]);
    expect(await r.lines('src/a.ts/index.ts')).toEqual(['~17', ' line 18', ' line 19', ' line 20', '+last']);
  });

  it('can have any name, and are not patterns', async () => {
    const { root } = project();
    const names = ['with space.ts', 'crème brûlée.ts', 'tab\there.ts', 'new\nline.ts', '-flag.ts', ':(top)x.ts', 'a*.ts', 'q"uote.ts'];
    for (const n of names) put(root, n, 'old\n');
    put(root, 'ab.ts', 'old\n');
    git(root, 'add', '-A');
    git(root, 'commit', '-qm', 'names');
    for (const n of [...names, 'ab.ts']) put(root, n, 'new\n');
    put(root, 'été new.ts', 'x\n');
    const r = await read(root);
    expect(r.files.map((f) => f.path).sort()).toEqual([...names, 'ab.ts', 'été new.ts'].sort());
    for (const n of names) expect(await r.lines(n)).toEqual(['-old', '+new']);
  });

  it('say when they are not text, a link, another repository or changed only in their permissions', async () => {
    const { root } = project();
    put(root, 'old.png', 'a\0b');
    put(root, 'sub/f.ts');
    commit(root, 'run.sh');
    put(root, 'old.png', 'a\0c');
    put(root, 'new.png', '\0');
    chmodSync(join(root, 'run.sh'), 0o755);
    symlinkSync('/etc/hosts', join(root, 'link'));
    git(root, 'init', '-q', 'nested');
    commit(join(root, 'nested'), 'n.ts');
    put(root, 'empty.ts', '');
    const r = await read(root);
    expect(brief(r.files)).toEqual(['new empty.ts +0 -0', 'new link +1 -0', 'new nested Another repository', 'new new.png Not text', 'changed old.png Not text', 'changed run.sh +0 -0']);
    expect(await r.lines('link')).toEqual(['+/etc/hosts']);
    expect(await r.lines('run.sh')).toEqual([]);
    expect(await r.lines('empty.ts')).toEqual([]);
  });

  it('do not count a worktree inside the project, and show a file git was told to forget', async () => {
    const { root } = project();
    git(root, 'worktree', 'add', '-q', '-b', 'in', join(root, 'inside'));
    git(root, 'rm', '-q', '--cached', 'gone.ts');
    const r = await read(root);
    expect(brief(r.files)).toEqual(['deleted gone.ts +0 -2', 'new gone.ts +2 -0']);
    expect(new Set(r.files.map((f) => f.key)).size).toBe(2);
    expect(await r.lines('gone.ts', 'new')).toEqual(['+one', '+two']);
  });

  it('are listed once in an unfinished merge', async () => {
    const { root, add } = project();
    const dir = add('work');
    commit(root, 'README.md', 'main\n');
    commit(dir, 'README.md', 'branch\n');
    expect(() => git(dir, 'merge', 'main')).toThrow();
    const r = await read(root, dir);
    expect(r.files.map((f) => [f.path, f.kind])).toEqual([['README.md', 'changed']]);
    expect(await r.lines('README.md')).toContain('+branch');
  });

  it('do not depend on the user\'s settings for git', async () => {
    const { root } = project();
    for (const [k, v] of [['color.ui', 'always'], ['diff.external', 'false'], ['diff.noprefix', 'true'], ['diff.renames', 'false'], ['diff.context', '0'], ['diff.suppressBlankEmpty', 'true']]) git(root, 'config', k!, v!);
    commit(root, 'b.ts', 'a\n\nb\n');
    put(root, 'b.ts', 'a\n\nc\n');
    expect(await (await read(root)).lines('b.ts')).toEqual([' a', ' ', '-b', '+c']);
  });

  it('are read without writing to the repository', async () => {
    const { root, add } = project();
    const dir = add('work');
    put(dir, 'README.md', 'changed\n');
    const index = join(git(dir, 'rev-parse', '--absolute-git-dir'), 'index');
    utimesSync(index, 1000, 1000);
    ran.length = 0;
    await (await read(root, dir)).lines('README.md');
    expect(statSync(index).mtimeMs).toBe(1_000_000);
    const reads = ['cat-file', 'diff', 'hash-object', 'ls-files', 'merge-base', 'rev-list', 'rev-parse', 'worktree'];
    expect(ran.map((a) => a.find((x) => !x.startsWith('-'))).filter((v) => !reads.includes(v!))).toEqual([]);
    expect(ran.some((a) => a[0] === 'hash-object' && a.includes('-w'))).toBe(false);
    expect(ran.filter((a) => a[0] === 'worktree').every((a) => a[1] === 'list')).toBe(true);
  });

  it('can be thousands', async () => {
    const { root } = project();
    for (let i = 0; i < 3000; i++) put(root, `many/${i}.ts`, 'a\nb\n');
    const r = await read(root);
    expect([r.files.length, r.added]).toEqual([3000, 6000]);
  });
});
