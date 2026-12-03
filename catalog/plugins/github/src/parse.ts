// Turns the output of `gh` and `git` into plain objects. No Obsidian or Helenite imports, so the tests run under Node.

export type PrState = 'open' | 'closed' | 'merged' | 'all';

export interface PullSummary {
  number: number;
  title: string;
  state: string;
  isDraft: boolean;
  author: string;
  updatedAt: string;
  headRefName: string;
  url: string;
}

export interface PullDetail extends PullSummary {
  body: string;
  baseRefName: string;
  createdAt: string;
  additions: number;
  deletions: number;
  changedFiles: number;
  reviewDecision: string;
  labels: string[];
  comments: { author: string; createdAt: string; body: string }[];
  checks: { name: string; conclusion: string }[];
}

export interface CommitSummary {
  sha: string;
  short: string;
  author: string;
  date: string;
  subject: string;
}

export interface CommitDetail {
  sha: string;
  short: string;
  author: string;
  email: string;
  date: string;
  subject: string;
  body: string;
  stat: string;
}

/** The field separator git's `--format` output uses (ASCII unit separator, never in a commit message in practice). */
export const SEP = '\x1f';

function list(raw: unknown, what: string): any[] {
  if (!Array.isArray(raw)) throw new Error(`${what} did not return a list.`);
  return raw;
}

function toPullSummary(r: any): PullSummary {
  return {
    number: Number(r.number),
    title: String(r.title ?? ''),
    state: String(r.state ?? ''),
    isDraft: Boolean(r.isDraft),
    author: String(r.author?.login ?? ''),
    updatedAt: String(r.updatedAt ?? ''),
    headRefName: String(r.headRefName ?? ''),
    url: String(r.url ?? ''),
  };
}

export function parsePulls(json: string): PullSummary[] {
  return list(JSON.parse(json), 'gh pr list').map(toPullSummary);
}

export function parsePull(json: string): PullDetail {
  const r = JSON.parse(json);
  return {
    ...toPullSummary(r),
    body: String(r.body ?? ''),
    baseRefName: String(r.baseRefName ?? ''),
    createdAt: String(r.createdAt ?? ''),
    additions: Number(r.additions ?? 0),
    deletions: Number(r.deletions ?? 0),
    changedFiles: Number(r.changedFiles ?? 0),
    reviewDecision: String(r.reviewDecision ?? ''),
    labels: list(r.labels ?? [], 'labels').map((l) => String(l.name)),
    comments: list(r.comments ?? [], 'comments').map((c) => ({
      author: String(c.author?.login ?? ''),
      createdAt: String(c.createdAt ?? ''),
      body: String(c.body ?? ''),
    })),
    checks: list(r.statusCheckRollup ?? [], 'statusCheckRollup').map((c) => ({
      name: String(c.name ?? c.context ?? ''),
      conclusion: String(c.conclusion || c.state || c.status || ''),
    })),
  };
}

/** Output of `git log --pretty=format:%H SEP %h SEP %an SEP %aI SEP %s`, one commit per line. */
export function parseCommits(text: string): CommitSummary[] {
  return text
    .split('\n')
    .filter((line) => line.length > 0)
    .map((line) => {
      const [sha, short, author, date, ...rest] = line.split(SEP);
      return { sha, short, author, date, subject: rest.join(SEP) };
    });
}

/** `show` is `git show -s --format=%H SEP %h SEP %an SEP %ae SEP %aI SEP %B`; `stat` is `git show --stat --format=`. */
export function parseCommitDetail(show: string, stat: string): CommitDetail {
  const [sha, short, author, email, date, ...message] = show.split(SEP);
  const [subject, ...body] = message.join(SEP).trim().split('\n');
  return {
    sha,
    short,
    author,
    email,
    date,
    subject: subject ?? '',
    body: body.join('\n').trim(),
    stat: stat.trim(),
  };
}
