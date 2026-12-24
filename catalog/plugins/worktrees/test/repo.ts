// Real git repositories in a temporary folder, with worktrees to check and remove. Only lsof is stood in for.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Worktrees, type Deps } from '../src/model';
import { runCommand, type Run } from '../src/run';
import type { Ticket } from '../src/sort';

export const SESSION = '11111111-1111-1111-1111-111111111111';
export const NAME = 'q-1-work';
/** A pid that no process has: above every system's maximum. */
export const DEAD = 2 ** 30;

export const ENV = {
  ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_ALLOW_PROTOCOL: 'file',
  GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t.test',
};
export const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, env: ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
export const put = (root: string, path: string, text = 'x\n') => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
export const commit = (cwd: string, path: string, text = 'x\n') => {
  put(cwd, path, text);
  git(cwd, 'add', '-A');
  git(cwd, 'commit', '-qm', path);
  return git(cwd, 'rev-parse', 'HEAD');
};

const temps: string[] = [];
export const cleanUp = () => {
  for (const d of temps.splice(0)) rmSync(d, { recursive: true, force: true });
};
export function temp(): string {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'worktrees-')));
  temps.push(base);
  return base;
}

/** A bare repository with one commit on main, and a clone of it. */
function repo(base: string, name: string, files: Record<string, string>) {
  const bare = join(base, `${name}.git`);
  const clone = join(base, name);
  git(base, 'init', '-q', '--bare', '-b', 'main', bare);
  git(base, 'clone', '-q', bare, clone);
  git(clone, 'checkout', '-qB', 'main');
  for (const [p, text] of Object.entries(files)) put(clone, p, text);
  git(clone, 'add', '-A');
  git(clone, 'commit', '-qm', 'first');
  git(clone, 'push', '-q', '-u', 'origin', 'main');
  return { bare, clone };
}

export const ticket = (t: Partial<Ticket> = {}): Ticket => ({ id: 'Q-1', title: 'Work', status: 'done', session: SESSION, log: [], ...t });

export function setup(o: { submodule?: boolean; none?: boolean } = {}) {
  const base = temp();
  const main = repo(base, 'app', { 'src/a.ts': 'a\n', 'dist/main.js': 'built\n', '.gitignore': 'node_modules/\n' }).clone;
  if (o.submodule) {
    const extras = repo(base, 'extras', { 'src/e.ts': 'e\n' });
    git(main, 'submodule', 'add', '-q', extras.bare, 'extras');
    git(main, 'commit', '-qm', 'extras');
    git(main, 'push', '-q');
  }
  const add = (name: string) => {
    const dir = join(main, '.claude/worktrees', name);
    git(main, 'worktree', 'add', '-q', '-b', `worktree-${name}`, dir, 'origin/main');
    if (o.submodule) git(dir, 'submodule', 'update', '-q', '--init');
    return dir;
  };
  const path = join(main, '.claude/worktrees', NAME);
  if (!o.none) add(NAME);

  const state = {
    root: main,
    tickets: [ticket()] as Ticket[] | null,
    live: [] as string[] | null,
    /** Every process's working folder and program; null when they cannot be listed. */
    running: [main] as string[] | null,
    roots: [main] as string[] | null,
    ran: [] as string[][],
  };
  const run: Run = async (cmd, args, cwd, opts) => {
    state.ran.push([cmd, ...args]);
    if (cmd !== 'lsof') return runCommand(cmd, args, cwd, opts, ENV);
    return state.running ? { code: 0, stdout: state.running.map((c, i) => `p${i + 1}\nfcwd\nn${c}\n`).join(''), stderr: '' } : { code: 1, stdout: '', stderr: 'no lsof' };
  };
  const deps: Deps = {
    root: () => state.root,
    roots: async () => {
      if (!state.roots) throw new Error('no answer');
      return state.roots;
    },
    tickets: () => state.tickets && new Map(state.tickets.map((t) => [t.id.toLowerCase(), [t]])),
    sessions: async () => state.live && new Set(state.live),
    changed: () => {},
    run,
  };
  const model = new Worktrees(deps);
  const row = (name = NAME) => model.rows().find((r) => r.facts.name === name);
  /** Checks everything and says which group `NAME` is in, with its badge and the whole reason. */
  const look = async (name = NAME) => {
    await model.check();
    const r = row(name);
    return r ? `${r.group}${r.reason ? `: ${r.reason.text}: ${r.reason.detail}` : ''}` : 'not listed';
  };
  return { base, main, path, add, state, deps, run, model, row, look };
}
