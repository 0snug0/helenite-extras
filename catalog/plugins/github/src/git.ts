// Runs git in the repository folder, for the commit history and the branch. Arguments go straight to the program (no shell).
import { execFile } from 'child_process';
import { parseCommitDetail, parseCommits, repoFromRemote, SEP, type CommitDetail, type CommitSummary } from './parse';

export interface GitContext {
  /** The repository folder. */
  cwd: string;
}

/** The Electron app starts with the GUI `PATH`, which lacks Homebrew's folders. */
export function withBinPaths(path: string | undefined): string {
  const have = (path ?? '').split(':').filter(Boolean);
  const extra = ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin'].filter((p) => !have.includes(p));
  return [...have, ...extra].join(':');
}

function run(args: string[], cwd: string): Promise<string> {
  const env = { ...process.env, PATH: withBinPaths(process.env.PATH) };
  return new Promise((resolve, reject) => {
    execFile('git', args, { cwd, env, maxBuffer: 32 * 1024 * 1024, timeout: 30_000 }, (err, stdout, stderr) => {
      if (!err) return resolve(stdout);
      reject(new Error(explain(cwd, stderr || err.message)));
    });
  });
}

/** A short message a person can act on, not a stack. */
export function explain(cwd: string, raw: string): string {
  const text = raw.trim();
  if (/ENOENT/.test(text)) return '"git" was not found. Install git.';
  if (/not a git repository/i.test(text)) return `${cwd} is not a git repository. Set the repository folder in the GitHub settings.`;
  return text.split('\n').slice(0, 3).join('\n') || 'git failed.';
}

export function listCommits(c: GitContext, limit: number): Promise<CommitSummary[]> {
  const format = ['%H', '%h', '%an', '%aI', '%s'].join(SEP);
  return run(['log', `-n${limit}`, `--format=${format}`], c.cwd).then(parseCommits);
}

export async function getCommit(c: GitContext, sha: string): Promise<CommitDetail> {
  const format = ['%H', '%h', '%an', '%ae', '%aI', '%B'].join(SEP);
  const [show, stat] = await Promise.all([run(['show', '-s', `--format=${format}`, sha], c.cwd), run(['show', '--stat', '--format=', sha], c.cwd)]);
  return parseCommitDetail(show, stat);
}

export async function currentBranch(c: GitContext): Promise<string> {
  return (await run(['rev-parse', '--abbrev-ref', 'HEAD'], c.cwd)).trim();
}

/** `owner/repo` of the `origin` remote. */
export async function remoteRepo(c: GitContext): Promise<string> {
  const url = (await run(['remote', 'get-url', 'origin'], c.cwd)).trim();
  const repo = repoFromRemote(url);
  if (!repo) throw new Error(`The origin remote (${url}) is not a GitHub repository. Set the repository in the GitHub settings.`);
  return repo;
}
