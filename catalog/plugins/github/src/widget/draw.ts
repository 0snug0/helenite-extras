// Draws the three widget sizes from loaded data. Pure drawing: the caller loads, picks the size and handles opening.
import { setTooltip } from 'obsidian';
import { ui } from 'helenite';
import { ago, prTone } from '../context';
import type { GithubState } from '../nav';
import type { CommitSummary, PullSummary } from '../parse';
import type { WidgetSize } from './size';

export type WidgetTab = 'pulls' | 'commits';

export interface WidgetData {
  branch: string;
  /** The pull request of this branch, if any. */
  pull: PullSummary | null;
  /** Every open pull request (the count). */
  openCount: number;
  /** The list the widget shows, by the `state` option. */
  pulls: PullSummary[];
  /** Only loaded for the large size. */
  commits: CommitSummary[];
}

export interface WidgetEnv {
  size: WidgetSize;
  tab: WidgetTab;
  /** The pull request filter in use, named in empty states. */
  state: string;
  open(state: GithubState): void;
  setTab(tab: WidgetTab): void;
}

/** Makes an element act as a button: click, Enter and Space call `fn`. */
export function activate(el: HTMLElement, label: string, fn: () => void): void {
  el.setAttr('role', 'button');
  el.setAttr('tabindex', '0');
  el.setAttr('aria-label', label);
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    fn();
  });
  el.addEventListener('keydown', (e) => {
    if (e.target !== el || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    e.stopPropagation();
    fn();
  });
}

function pullStatus(el: HTMLElement, pr: PullSummary | null): void {
  if (!pr) return void el.createSpan({ cls: 'github-widget-muted', text: 'No pull request for this branch.' });
  ui.statusText(el, pr.isDraft ? 'draft' : pr.state.toLowerCase(), pr.isDraft ? 'default' : prTone(pr.state));
  const t = el.createSpan({ cls: 'github-widget-strong', text: `PR #${pr.number}` });
  setTooltip(t, pr.title);
}

function summary(body: HTMLElement, d: WidgetData): void {
  const status = body.createDiv({ cls: 'github-widget-status' });
  pullStatus(status, d.pull);
  body.createDiv({ cls: 'github-widget-muted', text: `${d.openCount} open pull request${d.openCount === 1 ? '' : 's'}` });
}

function pullRows(parent: HTMLElement, pulls: PullSummary[], env: WidgetEnv, max: number): void {
  if (!pulls.length) return void ui.emptyState(parent, `No pull requests (${env.state}).`, { variant: 'pane' });
  for (const pr of pulls.slice(0, max)) {
    const row = ui.listRow(parent, { title: `#${pr.number} ${pr.title}`, meta: ago(pr.updatedAt) });
    setTooltip(row, pr.title);
    activate(row, `Open pull request #${pr.number}`, () => env.open({ screen: 'pull', number: pr.number }));
  }
}

function commitRows(parent: HTMLElement, commits: CommitSummary[], env: WidgetEnv): void {
  if (!commits.length) return void ui.emptyState(parent, 'No commits.', { variant: 'pane' });
  for (const c of commits) {
    const row = ui.listRow(parent, { title: c.subject, meta: ago(c.date), chips: [c.short] });
    setTooltip(row, c.subject);
    activate(row, `Open commit ${c.short}`, () => env.open({ screen: 'commit', sha: c.sha }));
  }
}

/** Draws the widget card for `env.size` into `parent`. Returns the card's element. */
export function drawWidget(parent: HTMLElement, d: WidgetData, env: WidgetEnv): HTMLElement {
  const large = env.size === 'large';
  const card = ui.card(parent, { title: large ? 'GitHub' : d.branch });
  const el = card.el;
  el.addClass('github-widget', `is-${env.size}`);
  if (!large) setTooltip(card.titleEl ?? el, d.branch);
  const list: GithubState = { screen: large && env.tab === 'commits' ? 'commits' : 'pulls' };
  activate(el, large ? 'Open the GitHub view' : `Open the GitHub view for ${d.branch}`, () => env.open(list));
  const body = card.body;
  if (env.size === 'small') return summary(body, d), el;
  if (env.size === 'medium') {
    summary(body, d);
    pullRows(body.createDiv({ cls: 'github-widget-rows' }), d.pulls, env, 2);
    return el;
  }
  const tabs = ui.tabs<WidgetTab>(body, {
    tabs: [
      { id: 'pulls', text: 'PRs', badge: d.openCount },
      { id: 'commits', text: 'Commits' },
    ],
    value: env.tab,
    onSelect: (id) => env.setTab(id),
  });
  // A tab press must not count as a click on the card.
  tabs.el.addEventListener('click', (e) => e.stopPropagation());
  tabs.el.addEventListener('keydown', (e) => e.stopPropagation());
  const rows = body.createDiv({ cls: 'github-widget-rows is-scroll' });
  if (env.tab === 'commits') commitRows(rows, d.commits, env);
  else pullRows(rows, d.pulls, env, 100);
  return el;
}
