// The two columns of the detail view: the side rail (facts, checks) and the main content (description, files, comments).
import { ui } from 'helenite';
import type { Markdown } from '../markdown';
import type { CommitDetail, PullDetail } from '../parse';
import { ago, checkTone } from '../context';
import type { ScreenEnv } from '../view/types';
import { drawFiles } from './files';

export function renderPullBody(side: HTMLElement, main: HTMLElement, pr: PullDetail, env: ScreenEnv): void {
  const { md } = env;
  ui.keyValue(side, [
    { key: 'Changes', value: `+${pr.additions} −${pr.deletions}` },
    { key: 'Files', value: `${pr.changedFiles}` },
    { key: 'Updated', value: ago(pr.updatedAt) },
  ]);
  if (pr.checks.length) {
    const group = ui.listGroup(side, { title: 'Checks', count: pr.checks.length });
    for (const c of pr.checks) {
      ui.listRow(group.body, { title: c.name, status: { text: c.conclusion.toLowerCase() || 'pending', tone: checkTone(c.conclusion) } });
    }
  }

  ui.sectionHeading(main, { title: 'Description', level: 3 });
  md(main.createDiv({ cls: 'github-md' }), pr.body.trim() || 'No description.');

  drawFiles(main, pr, env);

  ui.sectionHeading(main, { title: 'Comments', level: 3, extra: `${pr.comments.length}` });
  if (!pr.comments.length) return void ui.emptyState(main, 'No comments yet.', { variant: 'inline' });
  const thread = ui.thread(main);
  for (const c of pr.comments) {
    const card = ui.card(thread.entry().el, { title: `${c.author} · ${ago(c.createdAt)}`, compact: true });
    md(card.body.createDiv({ cls: 'github-md' }), c.body.trim());
  }
}

export function renderCommitBody(side: HTMLElement, main: HTMLElement, c: CommitDetail, md: Markdown): void {
  ui.keyValue(side, [
    { key: 'Commit', value: c.sha },
    { key: 'Author', value: `${c.author}` },
    { key: 'Email', value: c.email },
    { key: 'Date', value: ago(c.date) },
  ]);
  // `git show --stat` lines are "path | 4 ++--", then a summary line "2 files changed, ...".
  const lines = c.stat.split('\n').filter((l) => l.trim());
  const files = lines.filter((l) => l.includes('|'));
  if (files.length) {
    const group = ui.listGroup(side, { title: 'Files changed', count: files.length });
    for (const line of files) {
      const [name, change] = line.split('|');
      ui.listRow(group.body, { title: name.trim(), meta: change.trim() });
    }
  }

  ui.sectionHeading(main, { title: 'Message', level: 3 });
  md(main.createDiv({ cls: 'github-md' }), c.body || c.subject);
}
