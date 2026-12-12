// The two list screens: pull requests and commits. A row opens the item as another screen of the same view.
import { ui } from 'helenite';
import { ago, prTone } from '../context';
import type { CommitSummary, PullSummary } from '../parse';
import type { ScreenEnv } from '../view/types';

export function drawPulls(el: HTMLElement, pulls: PullSummary[], filter: string, env: ScreenEnv): void {
  if (!pulls.length) return void ui.emptyState(el, `No pull requests (${filter}).`, { variant: 'pane' });
  const group = ui.listGroup(el, { title: filter[0].toUpperCase() + filter.slice(1), count: pulls.length });
  for (const pr of pulls) {
    ui.listRow(group.body, {
      title: `#${pr.number} ${pr.title}`,
      // The sub line is for wide panes; narrow keeps one line per row.
      sub: env.compact ? undefined : `${pr.author} · ${pr.headRefName}`,
      meta: ago(pr.updatedAt),
      status: { text: pr.isDraft ? 'draft' : pr.state.toLowerCase(), tone: pr.isDraft ? 'default' : prTone(pr.state) },
      onClick: () => env.go({ screen: 'pull', number: pr.number }),
    });
  }
}

export function drawCommits(el: HTMLElement, commits: CommitSummary[], env: ScreenEnv): void {
  if (!commits.length) return void ui.emptyState(el, 'No commits.', { variant: 'pane' });
  const group = ui.listGroup(el, { title: 'Commits', count: commits.length });
  for (const c of commits) {
    ui.listRow(group.body, {
      title: c.subject,
      sub: env.compact ? undefined : c.author,
      meta: ago(c.date),
      chips: [c.short],
      onClick: () => env.go({ screen: 'commit', sha: c.sha }),
    });
  }
}
