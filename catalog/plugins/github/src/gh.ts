// Runs the GitHub CLI (`gh`) and git in the repository folder. Arguments go straight to the program (no shell).
import { execFile } from 'child_process';
import {
  parseCommitDetail,
  parseCommits,
  parsePull,
  parsePulls,
  type CommitDetail,
  type CommitSummary,
  type PrState,
  type PullDetail,
  type PullSummary,
  SEP,
} from './parse';

export interface GhContext {
  /** The repository folder. */
  cwd: string;
  /** The `gh` command. */
  ghPath: string;
}

const LIST_FIELDS = 'number,title,state,isDraft,author,updatedAt,headRefName,url';
const VIEW_FIELDS = `${LIST_FIELDS},body,baseRefName,createdAt,additions,deletions,changedFiles,reviewDecision,labels,comments,statusCheckRollup`;

function run(cmd: string, args: string[], cwd: string): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd, maxBuffer: 32 * 1024 * 1024, timeout: 30_000 }, (err, stdout, stderr) => {
      if (!err) return resolve(stdout);
      reject(new Error(explain(cmd, cwd, stderr || err.message)));
    });
  });
}

/** A short message a person can act on, not a stack. */
function explain(cmd: string, cwd: string, raw: string): string {
  const text = raw.trim();
  if (/ENOENT/.test(text)) return `"${cmd}" was not found. Install it, or set its path in the GitHub settings.`;
  if (/not a git repository/i.test(text)) return `${cwd} is not a git repository. Set the repository folder in the GitHub settings.`;
  if (/gh auth login|authentication|not logged/i.test(text)) return 'GitHub CLI is not signed in. Run "gh auth login" in a terminal.';
  if (/no pull requests? found/i.test(text)) return 'No pull request for this branch.';
  return text.split('\n').slice(0, 3).join('\n') || `${cmd} failed.`;
}

export function listPulls(c: GhContext, state: PrState, limit: number): Promise<PullSummary[]> {
  return run(c.ghPath, ['pr', 'list', '--state', state, '--limit', String(limit), '--json', LIST_FIELDS], c.cwd).then(parsePulls);
}

export function getPull(c: GhContext, number: number): Promise<PullDetail> {
  return run(c.ghPath, ['pr', 'view', String(number), '--json', VIEW_FIELDS], c.cwd).then(parsePull);
}

/** The pull request of the checked-out branch, or null when it has none. */
export async function currentPull(c: GhContext): Promise<PullSummary | null> {
  try {
    const out = await run(c.ghPath, ['pr', 'view', '--json', LIST_FIELDS], c.cwd);
    return parsePulls(`[${out}]`)[0] ?? null;
  } catch (e) {
    if (/No pull request for this branch/.test((e as Error).message)) return null;
    throw e;
  }
}

export function listCommits(c: GhContext, limit: number): Promise<CommitSummary[]> {
  const format = ['%H', '%h', '%an', '%aI', '%s'].join(SEP);
  return run('git', ['log', `-n${limit}`, `--format=${format}`], c.cwd).then(parseCommits);
}

export async function getCommit(c: GhContext, sha: string): Promise<CommitDetail> {
  const format = ['%H', '%h', '%an', '%ae', '%aI', '%B'].join(SEP);
  const [show, stat] = await Promise.all([
    run('git', ['show', '-s', `--format=${format}`, sha], c.cwd),
    run('git', ['show', '--stat', '--format=', sha], c.cwd),
  ]);
  return parseCommitDetail(show, stat);
}

export async function currentBranch(c: GhContext): Promise<string> {
  return (await run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], c.cwd)).trim();
}
