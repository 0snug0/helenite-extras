// Turns GitHub API results (`app.accounts.git`) and `git` output into plain objects. No Obsidian or Helenite imports, so the tests run under Node.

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
  files: PullFile[];
  /** The text of the changes of every file, as one `git diff`. Other people's text. */
  diff: string;
  /** The text was cut off (Helenite passes on the first 200 KB). */
  diffTruncated: boolean;
}

export interface PullFile {
  path: string;
  /** GitHub's word: added, removed, modified, renamed, copied, changed or unchanged. */
  status: string;
  additions: number;
  deletions: number;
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

/** The slice of `app.accounts.git` results the plugin reads (see Helenite's GitApi). */
export interface ApiPrSummary {
  number: number;
  state: string;
  draft: boolean;
  author: string;
  base: string;
  updatedAt: string;
  url: string;
  untrusted: { title: string; head: string };
}

export interface ApiPr extends ApiPrSummary {
  checks?: { checks?: { state: string; untrusted: { name: string } }[] };
  untrusted: ApiPrSummary['untrusted'] & {
    body?: string;
    comments?: { author: string; createdAt: string; untrusted: { body: string } }[];
    files?: { path: string; status?: string; additions?: number; deletions?: number }[];
    diff?: string;
    diffTruncated?: boolean;
  };
}

export function toPullSummary(r: ApiPrSummary): PullSummary {
  return {
    number: Number(r.number),
    title: String(r.untrusted?.title ?? ''),
    state: String(r.state ?? '').toUpperCase(),
    isDraft: Boolean(r.draft),
    author: String(r.author ?? ''),
    updatedAt: String(r.updatedAt ?? ''),
    headRefName: String(r.untrusted?.head ?? ''),
    url: String(r.url ?? ''),
  };
}

export function toPullDetail(r: ApiPr): PullDetail {
  const files = r.untrusted?.files ?? [];
  const comments = r.untrusted?.comments ?? [];
  return {
    ...toPullSummary(r),
    body: String(r.untrusted?.body ?? ''),
    baseRefName: String(r.base ?? ''),
    // The API's pull request has no creation time: the last update stands in for it.
    createdAt: String(r.updatedAt ?? ''),
    additions: files.reduce((n, f) => n + Number(f.additions ?? 0), 0),
    deletions: files.reduce((n, f) => n + Number(f.deletions ?? 0), 0),
    changedFiles: files.length,
    reviewDecision: '',
    labels: [],
    comments: comments.map((c) => ({ author: String(c.author ?? ''), createdAt: String(c.createdAt ?? ''), body: String(c.untrusted?.body ?? '') })),
    checks: (r.checks?.checks ?? []).map((c) => ({ name: String(c.untrusted?.name ?? ''), conclusion: String(c.state ?? '') })),
    files: files.map((f) => ({ path: String(f.path ?? ''), status: String(f.status ?? ''), additions: Number(f.additions ?? 0), deletions: Number(f.deletions ?? 0) })),
    diff: String(r.untrusted?.diff ?? ''),
    diffTruncated: Boolean(r.untrusted?.diffTruncated),
  };
}

/** `owner/repo` out of a git remote URL (https, ssh or scp style), or null when it is not a GitHub remote. */
export function repoFromRemote(url: string): string | null {
  const m = /github\.com[:/]+([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(url.trim());
  return m ? `${m[1]}/${m[2]}` : null;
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
