// Small pure helpers of the `github` view.
import type { GithubState } from '../nav';
import type { CommitSummary, PullSummary } from '../parse';

/** A stable key for a screen, for its saved scroll position. */
export function screenKey(s: GithubState): string {
  return s.screen === 'pull' ? `pull:${s.number}` : s.screen === 'commit' ? `commit:${s.sha}` : s.screen;
}

/** The tab title for a screen. */
export function titleOf(s: GithubState): string {
  if (s.screen === 'pull') return `PR #${s.number}`;
  if (s.screen === 'commit') return `Commit ${(s.sha ?? '').slice(0, 7)}`;
  return s.screen === 'commits' ? 'GitHub commits' : 'GitHub';
}

/** The repository's web address, read from a pull request's url ("https://github.com/o/r/pull/3"). */
export function repoUrl(data: PullSummary[] | CommitSummary[] | { kind: string; data: unknown }): string {
  const url = Array.isArray(data) ? (data[0] as Partial<PullSummary> | undefined)?.url : (data.data as Partial<PullSummary>).url;
  const m = /^(https?:\/\/[^/]+\/[^/]+\/[^/]+)\/pull\//.exec(url ?? '');
  return m ? m[1] : '';
}
